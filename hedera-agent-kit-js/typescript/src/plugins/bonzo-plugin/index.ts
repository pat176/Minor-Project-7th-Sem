import type { Context } from '@/shared/configuration';
import type { Plugin } from '@/shared/plugin';
import type { Tool } from '@/shared/tools';
import { getBonzoMarketInfo } from './tools/get-bonzo-market-info';
import { getBonzoAccountDashboard } from './tools/get-bonzo-account-dashboard';
import { getBonzoProtocolStats } from './tools/get-bonzo-protocol-stats';
import { getBonzoLendingRates } from './tools/get-bonzo-lending-rates';
import { getBonzoDeposit } from './tools/bonzo-deposit';
import { getBonzoWithdraw } from './tools/bonzo-withdraw';
import { getBonzoApprove } from './tools/bonzo-approve';

/**
 * Bonzo Finance Plugin for Hedera Agent Kit
 * 
 * Provides tools for interacting with Bonzo Finance lending protocol on Hedera:
 * - Market information and lending rates
 * - Account dashboard and portfolio analysis
 * - Protocol statistics and metrics
 * - Lending and borrowing rate monitoring
 */
export class BonzoPlugin implements Plugin {
  name = 'BonzoPlugin';
  description = 'Bonzo Finance lending protocol integration for Hedera - market data, lending rates, portfolio analysis, and transaction capabilities';

  tools(context: Context): Tool[] {
    return [
      // Market data and information tools
      getBonzoMarketInfo(context),
      getBonzoAccountDashboard(context),
      getBonzoProtocolStats(context),
      getBonzoLendingRates(context),
      // Transaction tools
      getBonzoDeposit(context),
      getBonzoWithdraw(context),
      getBonzoApprove(context),
    ];
  }
}

// Export plugin instance and tool names
export const bonzoPlugin = new BonzoPlugin();

// Tool name constants for easy reference
export const bonzoPluginToolNames = {
  // Market data tools
  GET_BONZO_MARKET_INFO_TOOL: 'getBonzoMarketInfo',
  GET_BONZO_ACCOUNT_DASHBOARD_TOOL: 'getBonzoAccountDashboard',
  GET_BONZO_PROTOCOL_STATS_TOOL: 'getBonzoProtocolStats',
  GET_BONZO_LENDING_RATES_TOOL: 'getBonzoLendingRates',
  // Transaction tools
  BONZO_DEPOSIT_TOOL: 'bonzoDeposit',
  BONZO_WITHDRAW_TOOL: 'bonzoWithdraw',
  BONZO_APPROVE_TOOL: 'bonzoApprove',
} as const;

export default bonzoPlugin;

