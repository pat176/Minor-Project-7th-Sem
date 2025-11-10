import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';
import { 
  bonzoTransactionClient, 
  bonzoWithdrawParameters, 
  BONZO_TRANSACTION_CONFIG,
  type BonzoWithdrawParams 
} from '../utils/bonzo-transaction-client';

/**
 * Bonzo Withdraw Tool
 * Enables users to withdraw tokens from Bonzo Finance lending protocol
 */

const getBonzoWithdrawPrompt = `
This tool enables withdrawals from Bonzo Finance, allowing you to claim your deposited tokens plus earned interest.

**🔥 LIVE MAINNET TOOL - REAL FUNDS INVOLVED 🔥**

**What it does:**
- Withdraws your deposited tokens from Bonzo Finance lending pools
- Automatically includes all accrued interest
- Burns your aTokens and returns the underlying tokens
- Provides immediate access to your funds

**Supported Tokens:**
- **HBAR** (withdraw from aWHBAR position)
- **SAUCE** (withdraw from aSAUCE position)
- **USDC** (withdraw from aUSDC position)

**How it works:**
1. Burns your aTokens (interest-bearing tokens)
2. Calculates total withdrawal amount (principal + interest)
3. Transfers the underlying tokens back to your account
4. Updates your lending position

**Important Notes:**
- You can withdraw any amount up to your total balance
- Withdrawals include all accrued interest automatically
- No penalties or fees for withdrawing
- Partial withdrawals are supported

**Security Features:**
- Only you can withdraw from your positions
- All transactions are atomic and secure
- Uses official Bonzo Finance smart contracts
- Transparent transaction tracking

**Returns:**
- Transaction confirmation details
- Total amount withdrawn (principal + interest)
- Updated account balance information
- Interest earned summary

Use this when users want to:
- Withdraw their deposited tokens plus interest
- Access their funds from Bonzo Finance
- Close or reduce their lending positions
- Realize their DeFi earnings

**Contract Details (Hedera Mainnet):**
- LendingPool: ${BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS}
- Network: Hedera Mainnet
- Protocol: Bonzo Finance
`;

async function executeBonzoWithdraw(
  client: Client,
  context: Context,
  params: BonzoWithdrawParams
): Promise<string> {
  try {
    console.log('💸 Starting Bonzo Finance withdrawal process...');

    // Validate required parameters
    if (!params.userAccountId) {
      if (!context.accountId) {
        throw new Error('User account ID is required for withdrawals. Please provide userAccountId parameter.');
      }
      params.userAccountId = context.accountId;
    }

    // Validate account ID format
    if (!/^0\.0\.\d+$/.test(params.userAccountId)) {
      throw new Error('Invalid Hedera account ID format. Expected: 0.0.xxxxx');
    }

    console.log(`🏦 Withdrawing ${params.amount} ${params.token} for account ${params.userAccountId}`);

    // Execute the withdrawal
    const result = await bonzoTransactionClient.withdrawToken(client, {
      token: params.token,
      amount: params.amount,
      userAccountId: params.userAccountId,
      operation: 'withdraw',
    });

    const response = {
      success: result.success,
      operation: 'bonzo_withdraw',
      token: params.token,
      amount: params.amount,
      userAccount: params.userAccountId,
      timestamp: new Date().toISOString(),
      transaction: {
        id: result.transactionId,
        message: result.message,
        metadata: result.metadata,
        error: result.error,
      },
      summary: result.success 
        ? `Successfully withdrew ${params.amount} ${params.token} from Bonzo Finance! This includes your principal deposit plus any earned interest.`
        : `Withdrawal failed: ${result.error || result.message}`,
      details: result.success ? {
        tokenWithdrawn: params.token,
        amountWithdrawn: params.amount,
        aTokensBurned: result.metadata?.aTokenBurned,
        userAddress: result.metadata?.userAddress,
        transactionStatus: result.metadata?.status,
      } : undefined,
      nextSteps: result.success ? [
        'Your tokens have been transferred to your account',
        'Check your account balance to confirm receipt',
        'Consider reinvesting in other DeFi opportunities',
        'Monitor your portfolio with dashboard tools',
      ] : [
        'Check your aToken balance in Bonzo Finance',
        'Ensure you have sufficient aTokens to withdraw',
        'Verify the withdrawal amount is within your balance',
        'Try again or contact support if issues persist',
      ],
      protocolInfo: {
        name: 'Bonzo Finance',
        network: 'Hedera Mainnet',
        lendingPool: BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS,
        documentation: 'https://docs.bonzo.finance/',
      },
    };

    return JSON.stringify(response, null, 2);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Bonzo withdrawal failed:', error);

    const errorResponse = {
      success: false,
      operation: 'bonzo_withdraw',
      error: errorMessage,
      timestamp: new Date().toISOString(),
      parameters: params,
      troubleshooting: {
        commonCauses: [
          'Insufficient aToken balance',
          'Withdrawal amount exceeds available balance',
          'Network connectivity issues',
          'Invalid account ID format',
        ],
        solutions: [
          'Check your aToken balance in Bonzo Finance',
          'Try withdrawing a smaller amount',
          'Verify your account has deposited tokens',
          'Ensure your account ID format is correct (0.0.xxxxx)',
        ],
      },
      support: {
        documentation: 'https://docs.bonzo.finance/',
        dashboard: 'Use getBonzoAccountDashboard to check your positions',
      },
    };

    return JSON.stringify(errorResponse, null, 2);
  }
}

export function getBonzoWithdraw(context: Context): Tool {
  return {
    method: 'bonzoWithdraw',
    name: 'bonzoWithdraw',
    description: getBonzoWithdrawPrompt,
    parameters: bonzoWithdrawParameters,
    execute: async (client: Client, contextParam: Context, params: BonzoWithdrawParams) => {
      return executeBonzoWithdraw(client, context, params);
    },
  };
}
