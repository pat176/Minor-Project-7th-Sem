import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';
import { getBonzoMarketData, BONZO_OPERATIONS } from '../utils/bonzo-api-client';

/**
 * Bonzo Market Information Tool
 * Fetches comprehensive market data and lending information from Bonzo Finance
 */

const getBonzoMarketInfoParameters = z.object({
  asset: z.string().optional()
    .describe('Specific asset to query (e.g., HBAR, SAUCE, USDC, xSAUCE). If not provided, returns all markets'),
  includeRates: z.boolean().optional().default(true)
    .describe('Include current lending and borrowing rates'),
  includeLiquidity: z.boolean().optional().default(true)
    .describe('Include available liquidity information'),
  includeUtilization: z.boolean().optional().default(true)
    .describe('Include utilization rates and ratios'),
  forceRefresh: z.boolean().optional().default(false)
    .describe('Force refresh data from API instead of using cache'),
});

const getBonzoMarketInfoPrompt = `
This tool fetches market information from Bonzo Finance, the leading lending protocol on Hedera.

Key features:
- Real-time lending and borrowing rates
- Available liquidity for each asset
- Utilization rates and market metrics
- Support for major Hedera tokens (HBAR, SAUCE, USDC, xSAUCE)

Use this tool when users ask about:
- Current lending rates for specific assets
- Available liquidity in Bonzo markets  
- Market utilization and borrowing capacity
- Comparing rates across different assets
- General Bonzo Finance market overview

The tool provides comprehensive market data including APY rates, total supplied/borrowed amounts, 
utilization ratios, and other key metrics for informed DeFi decision making.
`;

async function executeBonzoMarketInfo(
  client: Client,
  context: Context,
  params: z.infer<typeof getBonzoMarketInfoParameters>
): Promise<string> {
  try {
    console.log('🏦 Fetching Bonzo Finance market information...');

    // Use the new API client to fetch market data
    const useCache = !params.forceRefresh;
    const response = await getBonzoMarketData(useCache);

    if (!response.success) {
      throw new Error(response.error || 'Failed to fetch market data');
    }

    const marketData = response.data;
    
    // Filter by specific asset if requested
    let filteredData = marketData;
    if (params.asset) {
      const assetLower = params.asset.toLowerCase();
      if (Array.isArray(marketData)) {
        filteredData = marketData.filter((market: any) => 
          market.symbol?.toLowerCase().includes(assetLower) ||
          market.name?.toLowerCase().includes(assetLower) ||
          market.asset?.toLowerCase().includes(assetLower)
        );
      } else if (marketData.markets) {
        filteredData = {
          ...marketData,
          markets: marketData.markets.filter((market: any) => 
            market.symbol?.toLowerCase().includes(assetLower) ||
            market.name?.toLowerCase().includes(assetLower) ||
            market.asset?.toLowerCase().includes(assetLower)
          )
        };
      }
    }

    // Format response based on requested information
    const result = {
      success: true,
      timestamp: response.metadata.timestamp,
      cached: response.metadata.cached,
      requestId: response.metadata.requestId,
      query: {
        asset: params.asset || 'all',
        includeRates: params.includeRates,
        includeLiquidity: params.includeLiquidity,
        includeUtilization: params.includeUtilization,
      },
      data: filteredData,
      summary: generateMarketSummary(filteredData, params),
    };

    return JSON.stringify(result, null, 2);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Bonzo market info query failed:', error);

    return JSON.stringify({
      success: false,
      error: `Failed to fetch Bonzo market information: ${errorMessage}`,
      timestamp: new Date().toISOString(),
      suggestion: 'Try again or check if the Bonzo Finance API is available',
      query: params,
    }, null, 2);
  }
}

function generateMarketSummary(data: any, params: any): any {
  const summary: any = {
    totalMarkets: 0,
    availableAssets: [],
  };

  try {
    if (Array.isArray(data)) {
      summary.totalMarkets = data.length;
      summary.availableAssets = data.map((market: any) => market.symbol || market.asset || 'Unknown');
      
      if (params.includeRates) {
        summary.rateRanges = {
          supplyAPY: {
            min: Math.min(...data.map((m: any) => parseFloat(m.supplyAPY || m.lendingRate || 0))),
            max: Math.max(...data.map((m: any) => parseFloat(m.supplyAPY || m.lendingRate || 0))),
          },
          borrowAPY: {
            min: Math.min(...data.map((m: any) => parseFloat(m.borrowAPY || m.borrowingRate || 0))),
            max: Math.max(...data.map((m: any) => parseFloat(m.borrowAPY || m.borrowingRate || 0))),
          },
        };
      }
    } else if (data.markets) {
      summary.totalMarkets = data.markets.length;
      summary.availableAssets = data.markets.map((market: any) => market.symbol || market.asset || 'Unknown');
    } else {
      summary.note = 'Market data structure may vary. Full data available in the data field.';
    }

    if (params.includeLiquidity) {
      summary.liquidityNote = 'Liquidity information included in detailed market data';
    }

    if (params.includeUtilization) {
      summary.utilizationNote = 'Utilization rates included in detailed market data';
    }

  } catch (error) {
    summary.note = 'Could not generate detailed summary. Raw data available in data field.';
  }

  return summary;
}

export function getBonzoMarketInfo(context: Context): Tool {
  return {
    method: 'getBonzoMarketInfo',
    name: 'getBonzoMarketInfo',
    description: getBonzoMarketInfoPrompt,
    parameters: getBonzoMarketInfoParameters,
    execute: async (client: Client, contextParam: Context, params: z.infer<typeof getBonzoMarketInfoParameters>) => {
      return executeBonzoMarketInfo(client, context, params);
    },
  };
}