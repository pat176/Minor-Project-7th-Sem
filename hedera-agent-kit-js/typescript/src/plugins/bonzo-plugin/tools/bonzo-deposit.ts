import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';
import { 
  bonzoTransactionClient, 
  bonzoDepositParameters, 
  BONZO_TRANSACTION_CONFIG,
  type BonzoDepositParams 
} from '../utils/bonzo-transaction-client';

/**
 * Bonzo Deposit Tool
 * Enables users to deposit tokens into Bonzo Finance lending protocol to earn interest
 */

const getBonzoDepositPrompt = `
This tool enables deposits into Bonzo Finance, the leading DeFi lending protocol on Hedera.

**🔥 LIVE MAINNET TOOL - REAL FUNDS INVOLVED 🔥**

**What it does:**
- Deposits tokens into Bonzo Finance lending pools
- Automatically handles token association and approval if needed
- Returns interest-bearing aTokens representing your deposit
- Enables earning passive income through lending

**Supported Tokens:**
- **HBAR** (Native Hedera token) → receives aWHBAR
- **SAUCE** (SaucerSwap token) → receives aSAUCE  
- **USDC** (USD Coin stablecoin) → receives aUSDC

**How it works:**
1. Associates the token with your account (if needed)
2. Approves the lending pool to spend your tokens (if needed)
3. Deposits your tokens and receives aTokens in return
4. aTokens automatically accrue interest over time

**Security Features:**
- All transactions are atomic and reversible
- Uses official Bonzo Finance smart contracts
- Supports Hedera's native security features
- Transparent transaction tracking

**Returns:**
- Transaction details and confirmation
- aToken balance information
- Current lending APY rates
- Next steps guidance

Use this when users want to:
- Earn passive income on their crypto holdings
- Participate in DeFi lending on Hedera
- Deposit specific amounts of supported tokens
- Start earning interest immediately

**Contract Details (Hedera Mainnet):**
- LendingPool: ${BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS}
- Network: Hedera Mainnet
- Protocol: Bonzo Finance
`;

async function executeBonzoDeposit(
  client: Client,
  context: Context,
  params: BonzoDepositParams
): Promise<string> {
  try {
    console.log('💰 Starting Bonzo Finance deposit process...');

    // Validate required parameters
    if (!params.userAccountId) {
      if (!context.accountId) {
        throw new Error('User account ID is required for deposits. Please provide userAccountId parameter.');
      }
      params.userAccountId = context.accountId;
    }

    // Validate account ID format
    if (!/^0\.0\.\d+$/.test(params.userAccountId)) {
      throw new Error('Invalid Hedera account ID format. Expected: 0.0.xxxxx');
    }

    console.log(`🏦 Depositing ${params.amount} ${params.token} for account ${params.userAccountId}`);

    // Execute the complete deposit flow
    const results = await bonzoTransactionClient.completeDepositFlow(client, {
      token: params.token,
      amount: params.amount, // Amount is already validated and converted to number by Zod schema
      userAccountId: params.userAccountId,
      operation: 'deposit',
      skipAssociation: params.skipAssociation,
      skipApproval: params.skipApproval,
    });

    // Process results
    const successfulSteps = results.filter(r => r.success);
    const failedSteps = results.filter(r => !r.success);
    const finalResult = results[results.length - 1];

    const response = {
      success: finalResult.success,
      operation: 'bonzo_deposit',
      token: params.token,
      amount: params.amount,
      userAccount: params.userAccountId,
      timestamp: new Date().toISOString(),
      steps: {
        total: results.length,
        successful: successfulSteps.length,
        failed: failedSteps.length,
      },
      transactions: results.map(result => ({
        operation: result.operation,
        success: result.success,
        transactionId: result.transactionId,
        message: result.message,
        metadata: result.metadata,
        error: result.error,
      })),
      summary: finalResult.success 
        ? `Successfully deposited ${params.amount} ${params.token} into Bonzo Finance! You will receive a${params.token === 'HBAR' ? 'WHBAR' : params.token} tokens that earn interest automatically.`
        : `Deposit failed: ${finalResult.error || finalResult.message}`,
      nextSteps: finalResult.success ? [
        'Your aTokens will automatically accrue interest',
        'You can withdraw anytime using the bonzo withdraw tool',
        'Check your portfolio with the Bonzo dashboard tool',
        'Monitor your earnings through the Bonzo stats tools',
      ] : [
        'Check your account balance and try again',
        'Ensure you have sufficient tokens for the deposit',
        'Verify your account has the necessary permissions',
        'Contact support if the issue persists',
      ],
      protocolInfo: {
        name: 'Bonzo Finance',
        network: 'Hedera Mainnet',
        lendingPool: BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS,
        documentation: 'https://docs.bonzo.finance/',
      },
    };
    console.log('🏦 Deposit response:', response);

    return JSON.stringify(response, null, 2);

  } catch (error) {
    console.log('🏦 Deposit error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Bonzo deposit failed:', error);

    const errorResponse = {
      success: false,
      operation: 'bonzo_deposit',
      error: errorMessage,
      timestamp: new Date().toISOString(),
      parameters: params,
      troubleshooting: {
        commonCauses: [
          'Insufficient token balance',
          'Account not associated with token',
          'Network connectivity issues',
          'Invalid account ID format',
        ],
        solutions: [
          'Check your token balance before depositing',
          'Ensure your account is properly configured',
          'Try again with a smaller amount',
          'Verify your account ID format (0.0.xxxxx)',
        ],
      },
      support: {
        documentation: 'https://docs.bonzo.finance/',
        community: 'https://discord.gg/bonzo-finance',
      },
    };

    return JSON.stringify(errorResponse, null, 2);
  }
}

export function getBonzoDeposit(context: Context): Tool {
  return {
    method: 'bonzoDeposit',
    name: 'bonzoDeposit',
    description: getBonzoDepositPrompt,
    parameters: bonzoDepositParameters,
    execute: async (client: Client, contextParam: Context, params: BonzoDepositParams) => {
      return executeBonzoDeposit(client, context, params);
    },
  };
}
