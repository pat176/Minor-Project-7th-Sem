import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';

/**
 * Bonzo Lending Rates Tool
 * Fetches current lending and borrowing rates for all supported assets on Bonzo Finance
 */

const getBonzoLendingRatesParameters = z.object({
  asset: z.string().optional()
    .describe('Specific asset to query rates for (e.g., HBAR, SAUCE, USDC, xSAUCE). If not provided, returns rates for all assets'),
  compareRates: z.boolean().optional().default(false)
    .describe('Include rate comparisons and rankings across assets'),
  includeHistorical: z.boolean().optional().default(false)
    .describe('Include historical rate trends (7d, 30d averages)'),
  includeAPY: z.boolean().optional().default(true)
    .describe('Include APY calculations in addition to APR'),
  sortBy: z.enum(['supplyRate', 'borrowRate', 'utilization', 'liquidity']).optional().default('supplyRate')
    .describe('Sort assets by: supplyRate (default), borrowRate, utilization, or liquidity'),
});

// Bonzo Finance API configuration
const BONZO_CONFIG = {
  BASE_URL: 'https://bonzo-data-api-eceac9d8a2aa.herokuapp.com',
  ENDPOINTS: {
    MARKET: '/market',
  },
};

// Simple cache for API responses
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 20000; // 20 seconds for rate data

async function fetchWithCache(url: string): Promise<any> {
  const now = Date.now();
  const cached = cache.get(url);
  
  if (cached && (now - cached.timestamp) < CACHE_TTL) {
    return cached.data;
  }

  try {
    const response = await fetch(url, {
      headers: {
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`Bonzo API error: ${response.status} ${response.statusText}`);
    }

    const data = await response.json();
    cache.set(url, { data, timestamp: now });
    return data;
  } catch (error) {
    throw new Error(`Failed to fetch Bonzo lending rates: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function normalizeAssetName(asset: string): string {
  const assetUpper = asset.toUpperCase();
  const assetMap: { [key: string]: string } = {
    'HBAR': 'WHBAR',
    'WHBAR': 'WHBAR',
    'SAUCE': 'SAUCE',
    'XSAUCE': 'xSAUCE',
    'USDC': 'USDC',
  };

  return assetMap[assetUpper] || asset;
}

function filterMarketsByAsset(markets: any[], asset?: string): any[] {
  if (!asset) return markets;
  
  const normalizedAsset = normalizeAssetName(asset);
  return markets.filter(market => 
    market.symbol?.toUpperCase() === normalizedAsset.toUpperCase() ||
    market.underlyingSymbol?.toUpperCase() === normalizedAsset.toUpperCase()
  );
}

function calculateAPY(apr: number): number {
  // Convert APR to APY using compound interest formula
  // APY = (1 + APR/n)^n - 1, where n is compounding frequency (daily = 365)
  if (!apr || apr === 0) return 0;
  return ((1 + apr / 36500) ** 365 - 1) * 100;
}

function formatRateData(market: any, params: z.infer<typeof getBonzoLendingRatesParameters>) {
  const supplyAPR = parseFloat(market.supplyRate || '0');
  const borrowAPR = parseFloat(market.borrowRate || '0');

  const baseData = {
    asset: market.underlyingSymbol || market.symbol,
    symbol: market.symbol,
    supplyAPR: supplyAPR,
    borrowAPR: borrowAPR,
    utilizationRate: parseFloat(market.utilizationRate || '0'),
    totalSupply: market.totalSupply,
    totalBorrow: market.totalBorrow,
    availableLiquidity: market.availableLiquidity,
  };

  let additionalData: any = {};

  if (params.includeAPY) {
    additionalData.supplyAPY = calculateAPY(supplyAPR);
    additionalData.borrowAPY = calculateAPY(borrowAPR);
    additionalData.netAPY = calculateAPY(supplyAPR) - calculateAPY(borrowAPR);
  }

  if (params.includeHistorical && market.historicalRates) {
    additionalData.historical = {
      supplyRate7dAvg: market.historicalRates.supplyRate7dAvg,
      borrowRate7dAvg: market.historicalRates.borrowRate7dAvg,
      supplyRate30dAvg: market.historicalRates.supplyRate30dAvg,
      borrowRate30dAvg: market.historicalRates.borrowRate30dAvg,
    };
  }

  return { ...baseData, ...additionalData };
}

function sortMarkets(markets: any[], sortBy: string): any[] {
  return markets.sort((a, b) => {
    let aValue = 0;
    let bValue = 0;

    switch (sortBy) {
      case 'borrowRate':
        aValue = parseFloat(a.borrowAPR || a.borrowRate || '0');
        bValue = parseFloat(b.borrowAPR || b.borrowRate || '0');
        break;
      case 'utilization':
        aValue = parseFloat(a.utilizationRate || '0');
        bValue = parseFloat(b.utilizationRate || '0');
        break;
      case 'liquidity':
        aValue = parseFloat(a.availableLiquidity || '0');
        bValue = parseFloat(b.availableLiquidity || '0');
        break;
      case 'supplyRate':
      default:
        aValue = parseFloat(a.supplyAPR || a.supplyRate || '0');
        bValue = parseFloat(b.supplyAPR || b.supplyRate || '0');
        break;
    }

    return bValue - aValue; // Descending order
  });
}

function generateRateComparison(markets: any[]) {
  if (markets.length === 0) return null;

  const sortedBySupply = [...markets].sort((a, b) => 
    parseFloat(b.supplyAPR || '0') - parseFloat(a.supplyAPR || '0')
  );
  
  const sortedByBorrow = [...markets].sort((a, b) => 
    parseFloat(a.borrowAPR || '0') - parseFloat(b.borrowAPR || '0')
  );

  return {
    bestSupplyRates: sortedBySupply.slice(0, 3).map(m => ({
      asset: m.asset,
      supplyAPR: m.supplyAPR,
      supplyAPY: m.supplyAPY,
    })),
    bestBorrowRates: sortedByBorrow.slice(0, 3).map(m => ({
      asset: m.asset,
      borrowAPR: m.borrowAPR,
      borrowAPY: m.borrowAPY,
    })),
    averageSupplyRate: markets.reduce((sum, m) => sum + parseFloat(m.supplyAPR || '0'), 0) / markets.length,
    averageBorrowRate: markets.reduce((sum, m) => sum + parseFloat(m.borrowAPR || '0'), 0) / markets.length,
  };
}

async function getBonzoLendingRatesExecute(
  client: Client,
  context: Context,
  params: z.infer<typeof getBonzoLendingRatesParameters>,
): Promise<any> {
  try {
    const marketUrl = `${BONZO_CONFIG.BASE_URL}${BONZO_CONFIG.ENDPOINTS.MARKET}`;
    const marketData = await fetchWithCache(marketUrl);
    
    const markets = Array.isArray(marketData) ? marketData : marketData.markets || [];
    const filteredMarkets = filterMarketsByAsset(markets, params.asset);
    const formattedMarkets = filteredMarkets.map(market => formatRateData(market, params));
    const sortedMarkets = sortMarkets(formattedMarkets, params.sortBy);

    let responseData: any = {
      rates: sortedMarkets,
      totalAssets: markets.length,
      filteredCount: sortedMarkets.length,
      filters: {
        asset: params.asset,
        sortBy: params.sortBy,
        includeAPY: params.includeAPY,
        includeHistorical: params.includeHistorical,
      },
      timestamp: new Date().toISOString(),
    };

    if (params.compareRates && sortedMarkets.length > 1) {
      responseData.comparison = generateRateComparison(sortedMarkets);
    }

    return {
      success: true,
      data: responseData,
      message: params.asset 
        ? `Lending rates retrieved for ${params.asset}`
        : `Lending rates retrieved for ${sortedMarkets.length} assets`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      message: 'Failed to retrieve Bonzo lending rates',
    };
  }
}

export function getBonzoLendingRates(context: Context = {}): Tool {
  return {
    name: 'getBonzoLendingRates',
    method: 'getBonzoLendingRates',
    description: 'Retrieve current lending and borrowing rates from Bonzo Finance for all supported assets. Compare rates, analyze trends, and find the best yield opportunities.',
    parameters: getBonzoLendingRatesParameters,
    execute: getBonzoLendingRatesExecute,
  };
}



