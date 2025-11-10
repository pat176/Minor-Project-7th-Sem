import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';

/**
 * Bonzo Account Dashboard Tool
 * Fetches account-specific data from Bonzo Finance including positions, earnings, and portfolio metrics
 */

const getBonzoAccountDashboardParameters = z.object({
  accountId: z.string().optional()
    .describe('Hedera account ID to query (e.g., 0.0.123456). If not provided, uses context account'),
  includePositions: z.boolean().optional().default(true)
    .describe('Include lending and borrowing positions'),
  includeEarnings: z.boolean().optional().default(true)
    .describe('Include earnings and interest accrued'),
  includeHealthFactor: z.boolean().optional().default(true)
    .describe('Include account health factor and liquidation risk'),
  includeHistory: z.boolean().optional().default(false)
    .describe('Include transaction history (may increase response time)'),
});

// Bonzo Finance API configuration
const BONZO_CONFIG = {
  BASE_URL: 'https://bonzo-data-api-eceac9d8a2aa.herokuapp.com',
  ENDPOINTS: {
    DASHBOARD: '/dashboard',
  },
};

// Simple cache for API responses (shorter TTL for account data)
const cache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 15000; // 15 seconds for account data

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
    throw new Error(`Failed to fetch Bonzo account dashboard: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

function formatAccountData(accountData: any, params: z.infer<typeof getBonzoAccountDashboardParameters>) {
  const baseData = {
    accountId: accountData.accountId,
    totalSupplied: accountData.totalSupplied,
    totalBorrowed: accountData.totalBorrowed,
    netWorth: accountData.netWorth,
    lastUpdated: accountData.lastUpdated,
  };

  let additionalData: any = {};

  if (params.includePositions && accountData.positions) {
    additionalData.positions = {
      lending: accountData.positions.lending || [],
      borrowing: accountData.positions.borrowing || [],
      collateral: accountData.positions.collateral || [],
    };
  }

  if (params.includeEarnings && accountData.earnings) {
    additionalData.earnings = {
      totalEarned: accountData.earnings.totalEarned,
      dailyEarnings: accountData.earnings.dailyEarnings,
      weeklyEarnings: accountData.earnings.weeklyEarnings,
      monthlyEarnings: accountData.earnings.monthlyEarnings,
      earningsByAsset: accountData.earnings.byAsset || {},
    };
  }

  if (params.includeHealthFactor) {
    additionalData.healthMetrics = {
      healthFactor: accountData.healthFactor,
      liquidationThreshold: accountData.liquidationThreshold,
      collateralizationRatio: accountData.collateralizationRatio,
      liquidationRisk: accountData.healthFactor < 1.1 ? 'high' : 
                       accountData.healthFactor < 1.5 ? 'medium' : 'low',
    };
  }

  if (params.includeHistory && accountData.history) {
    additionalData.recentTransactions = accountData.history.slice(0, 10); // Last 10 transactions
  }

  return { ...baseData, ...additionalData };
}

function calculatePortfolioMetrics(accountData: any) {
  const totalSupplied = parseFloat(accountData.totalSupplied || '0');
  const totalBorrowed = parseFloat(accountData.totalBorrowed || '0');
  
  return {
    portfolioValue: totalSupplied - totalBorrowed,
    borrowingPower: totalSupplied * 0.75, // Assuming 75% LTV
    utilizationRate: totalBorrowed / Math.max(totalSupplied, 1) * 100,
    availableToBorrow: Math.max(0, (totalSupplied * 0.75) - totalBorrowed),
  };
}

async function getBonzoAccountDashboardExecute(
  client: Client,
  context: Context,
  params: z.infer<typeof getBonzoAccountDashboardParameters>,
): Promise<any> {
  // Use provided accountId or fall back to context
  const accountId = params.accountId || context.accountId;
  
  if (!accountId) {
    return {
      success: false,
      error: 'Account ID is required',
      message: 'Please provide an account ID or ensure it is available in the context',
    };
  }

  try {
    const dashboardUrl = `${BONZO_CONFIG.BASE_URL}${BONZO_CONFIG.ENDPOINTS.DASHBOARD}?accountId=${accountId}`;
    const accountData = await fetchWithCache(dashboardUrl);
    
    if (!accountData || accountData.error) {
      return {
        success: false,
        error: accountData?.error || 'Account not found or has no Bonzo activity',
        message: `No Bonzo Finance data found for account ${accountId}`,
      };
    }

    const formattedData = formatAccountData(accountData, params);
    const portfolioMetrics = calculatePortfolioMetrics(accountData);

    return {
      success: true,
      data: {
        account: formattedData,
        portfolioMetrics,
        summary: {
          hasActivePositions: (formattedData.positions?.lending?.length > 0) || 
                              (formattedData.positions?.borrowing?.length > 0),
          isHealthy: formattedData.healthMetrics?.healthFactor > 1.1,
          totalAssets: Object.keys(formattedData.positions?.lending || {}).length +
                       Object.keys(formattedData.positions?.borrowing || {}).length,
        },
        timestamp: new Date().toISOString(),
      },
      message: `Dashboard data retrieved for account ${accountId}`,
    };
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      message: `Failed to retrieve dashboard for account ${accountId}`,
    };
  }
}

export function getBonzoAccountDashboard(context: Context = {}): Tool {
  return {
    name: 'getBonzoAccountDashboard',
    method: 'getBonzoAccountDashboard',
    description: 'Retrieve account dashboard and portfolio information from Bonzo Finance. Shows lending positions, earnings, health factor, and portfolio metrics for a specific Hedera account.',
    parameters: getBonzoAccountDashboardParameters,
    execute: getBonzoAccountDashboardExecute,
  };
}


