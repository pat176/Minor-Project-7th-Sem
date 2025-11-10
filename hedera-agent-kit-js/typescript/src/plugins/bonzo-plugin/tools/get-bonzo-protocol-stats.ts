import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';

/**
 * Bonzo Protocol Statistics Tool
 * Fetches protocol-level statistics and metrics from Bonzo Finance
 */

const getBonzoProtocolStatsParameters = z.object({
  includeTokenInfo: z.boolean().optional().default(true)
    .describe('Include BONZO token information and circulation data'),
  includeTVL: z.boolean().optional().default(true)
    .describe('Include Total Value Locked (TVL) breakdown'),
  includeUserMetrics: z.boolean().optional().default(true)
    .describe('Include user count and activity metrics'),
  includeHistorical: z.boolean().optional().default(false)
    .describe('Include historical data trends (may increase response time)'),
});

// Bonzo Finance API configuration
const BONZO_CONFIG = {
  BASE_URL: 'https://bonzo-data-api-eceac9d8a2aa.herokuapp.com',
  ENDPOINTS: {
    STATS: '/stats',
    INFO: '/info',
    BONZO_TOKEN: '/bonzo',
    BONZO_CIRCULATION: '/bonzo/circulation',
  },
};

// Simple cache for API responses
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 60000; // 60 seconds for protocol stats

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
    throw new Error(`Failed to fetch Bonzo protocol stats: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

async function fetchMultipleEndpoints(endpoints: string[]): Promise<{ [key: string]: any }> {
  const results: { [key: string]: any } = {};
  
  await Promise.allSettled(
    endpoints.map(async (endpoint) => {
      try {
        const url = `${BONZO_CONFIG.BASE_URL}${endpoint}`;
        const data = await fetchWithCache(url);
        results[endpoint] = data;
      } catch (error) {
        console.warn(`Failed to fetch ${endpoint}:`, error);
        results[endpoint] = null;
      }
    })
  );

  return results;
}

function formatProtocolStats(statsData: any, params: z.infer<typeof getBonzoProtocolStatsParameters>) {
  const baseStats = {
    totalValueLocked: statsData['/stats']?.totalValueLocked,
    totalSupplied: statsData['/stats']?.totalSupplied,
    totalBorrowed: statsData['/stats']?.totalBorrowed,
    protocolRevenue: statsData['/stats']?.protocolRevenue,
    activeMarkets: statsData['/stats']?.activeMarkets,
  };

  let additionalData: any = {};

  if (params.includeTokenInfo && statsData['/bonzo']) {
    additionalData.bonzoToken = {
      price: statsData['/bonzo']?.price,
      marketCap: statsData['/bonzo']?.marketCap,
      totalSupply: statsData['/bonzo']?.totalSupply,
      circulatingSupply: statsData['/bonzo/circulation']?.circulatingSupply,
      holders: statsData['/bonzo']?.holders,
    };
  }

  if (params.includeTVL && statsData['/stats']) {
    additionalData.tvlBreakdown = {
      byAsset: statsData['/stats']?.tvlByAsset || {},
      growth24h: statsData['/stats']?.tvlGrowth24h,
      growth7d: statsData['/stats']?.tvlGrowth7d,
      growth30d: statsData['/stats']?.tvlGrowth30d,
    };
  }

  if (params.includeUserMetrics && statsData['/info']) {
    additionalData.userMetrics = {
      totalUsers: statsData['/info']?.totalUsers,
      activeUsers24h: statsData['/info']?.activeUsers24h,
      activeUsers7d: statsData['/info']?.activeUsers7d,
      newUsers24h: statsData['/info']?.newUsers24h,
      transactionCount: statsData['/info']?.transactionCount,
    };
  }

  return { ...baseStats, ...additionalData };
}

function calculateProtocolHealth(statsData: any) {
  const totalSupplied = parseFloat(statsData['/stats']?.totalSupplied || '0');
  const totalBorrowed = parseFloat(statsData['/stats']?.totalBorrowed || '0');
  
  const utilizationRate = totalBorrowed / Math.max(totalSupplied, 1) * 100;
  const liquidityRatio = (totalSupplied - totalBorrowed) / Math.max(totalSupplied, 1) * 100;
  
  return {
    overallUtilization: utilizationRate,
    availableLiquidity: liquidityRatio,
    healthStatus: utilizationRate > 90 ? 'high_utilization' : 
                  utilizationRate > 70 ? 'moderate_utilization' : 'healthy',
    riskLevel: utilizationRate > 85 ? 'high' : 
               utilizationRate > 60 ? 'medium' : 'low',
  };
}

async function getBonzoProtocolStatsExecute(
  client: Client,
  context: Context,
  params: z.infer<typeof getBonzoProtocolStatsParameters>,
): Promise<any> {
  try {
    // Determine which endpoints to fetch based on parameters
    let endpoints = ['/stats'];
    
    if (params.includeTokenInfo) {
      endpoints.push('/bonzo', '/bonzo/circulation');
    }
    
    if (params.includeUserMetrics) {
      endpoints.push('/info');
    }

    const statsData = await fetchMultipleEndpoints(endpoints);
    
    if (!statsData['/stats']) {
      throw new Error('Failed to fetch core protocol statistics');
    }

    const formattedStats = formatProtocolStats(statsData, params);
    const protocolHealth = calculateProtocolHealth(statsData);

    return {
      success: true,
      data: {
        protocolStats: formattedStats,
        protocolHealth,
        metadata: {
          lastUpdated: statsData['/stats']?.lastUpdated,
          dataSource: 'Bonzo Finance API',
          network: 'Hedera Mainnet',
        },
        timestamp: new Date().toISOString(),
      },
      message: 'Bonzo Finance protocol statistics retrieved successfully',
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      message: 'Failed to retrieve Bonzo Finance protocol statistics',
    };
  }
}

export function getBonzoProtocolStats(context: Context = {}): Tool {
  return {
    name: 'getBonzoProtocolStats',
    method: 'getBonzoProtocolStats',
    description: 'Retrieve protocol-level statistics and metrics from Bonzo Finance including TVL, user metrics, BONZO token information, and protocol health indicators.',
    parameters: getBonzoProtocolStatsParameters,
    execute: getBonzoProtocolStatsExecute,
  };
}



