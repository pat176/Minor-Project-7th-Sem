import { z } from 'zod';
import { Client } from '@hashgraph/sdk';
import type { Context } from '@/shared/configuration';
import type { Tool } from '@/shared/tools';
import { 
  bonzoTransactionClient, 
  bonzoApproveParameters, 
  BONZO_TRANSACTION_CONFIG,
  type BonzoApproveParams 
} from '../utils/bonzo-transaction-client';

/**
 * Bonzo Token Approval Tool
 * Enables users to approve tokens for Bonzo Finance lending pool operations
 */

const getBonzoApprovePrompt = `
This tool approves token allowances for Bonzo Finance lending pool, enabling deposit operations.

**🔥 LIVE MAINNET TOOL - REAL FUNDS INVOLVED 🔥**

**What it does:**
- Grants permission for Bonzo Finance to spend your tokens
- Required step before depositing tokens (except HBAR)
- Sets up allowances for the lending pool contract
- Enables seamless deposit transactions

**Supported Tokens:**
- **SAUCE** (SaucerSwap token) - requires approval before deposits
- **USDC** (USD Coin stablecoin) - requires approval before deposits
- **Note:** HBAR deposits don't require separate approval

**How it works:**
1. Creates an allowance transaction for the specified token
2. Sets Bonzo lending pool as the approved spender
3. Allows the pool to transfer your tokens during deposits
4. Enables subsequent deposit operations

**When to use:**
- Before making your first deposit of a token
- When your current allowance is insufficient
- To increase spending limits for larger deposits
- As part of the complete deposit flow

**Security Features:**
- You control the exact amount approved
- Approvals are specific to Bonzo Finance only
- Can be revoked or modified anytime
- Transparent on-chain permissions

**Important Notes:**
- Only approves the exact amount you specify
- Doesn't transfer tokens, just grants permission
- Required for ERC20-style tokens (SAUCE, USDC)
- Native HBAR doesn't need approval

**Returns:**
- Transaction confirmation details
- Approval amount and token information
- Spender contract details
- Next steps guidance

Use this when users want to:
- Prepare tokens for Bonzo Finance deposits
- Set up allowances before depositing
- Manage their token spending permissions
- Enable DeFi operations on Hedera

**Contract Details (Hedera Mainnet):**
- LendingPool: ${BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS}
- Network: Hedera Mainnet
- Protocol: Bonzo Finance
`;

async function executeBonzoApprove(
  client: Client,
  context: Context,
  params: BonzoApproveParams
): Promise<string> {
  try {
    console.log('✅ Starting Bonzo Finance token approval process...');

    // Validate required parameters
    if (!params.userAccountId) {
      if (!context.accountId) {
        throw new Error('User account ID is required for approvals. Please provide userAccountId parameter.');
      }
      params.userAccountId = context.accountId;
    }

    // Validate account ID format
    if (!/^0\.0\.\d+$/.test(params.userAccountId)) {
      throw new Error('Invalid Hedera account ID format. Expected: 0.0.xxxxx');
    }

    // Check if token needs approval
    const tokenConfig = bonzoTransactionClient.getTokenConfig(params.token);
    if (tokenConfig.isNativeHbar) {
      const response = {
        success: true,
        operation: 'bonzo_approve',
        token: params.token,
        amount: params.amount,
        userAccount: params.userAccountId,
        timestamp: new Date().toISOString(),
        message: `${params.token} is native HBAR and doesn't require approval for Bonzo Finance deposits`,
        summary: `No approval needed! You can deposit ${params.token} directly without this step.`,
        nextSteps: [
          'Proceed directly to deposit using bonzoDeposit tool',
          'HBAR deposits are processed automatically',
          'No additional approvals required',
        ],
        protocolInfo: {
          name: 'Bonzo Finance',
          network: 'Hedera Mainnet',
          note: 'Native HBAR uses payable amount, not allowances',
        },
      };

      return JSON.stringify(response, null, 2);
    }

    console.log(`🏦 Approving ${params.amount} ${params.token} for Bonzo Finance lending pool`);

    // Convert amount to base units
    const amountInBaseUnits = bonzoTransactionClient.convertToBaseUnits(params.amount, tokenConfig.decimals);

    // Execute the approval
    const result = await bonzoTransactionClient.approveToken(client, {
      tokenId: tokenConfig.tokenId,
      userAccountId: params.userAccountId,
      amount: amountInBaseUnits,
      tokenSymbol: tokenConfig.symbol,
    });

    const response = {
      success: result.success,
      operation: 'bonzo_approve',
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
        ? `Successfully approved ${params.amount} ${params.token} for Bonzo Finance! You can now deposit these tokens.`
        : `Approval failed: ${result.error || result.message}`,
      details: result.success ? {
        tokenApproved: params.token,
        amountApproved: params.amount,
        amountInBaseUnits: amountInBaseUnits,
        spenderContract: result.metadata?.spender,
        tokenId: tokenConfig.tokenId,
        transactionStatus: result.metadata?.status,
      } : undefined,
      nextSteps: result.success ? [
        'Your tokens are now approved for Bonzo Finance',
        'Proceed with deposit using bonzoDeposit tool',
        'The approval covers up to the specified amount',
        'You can deposit multiple times within this allowance',
      ] : [
        'Check your account balance and permissions',
        'Ensure you own the tokens you want to approve',
        'Verify your account ID is correct',
        'Try again or contact support if issues persist',
      ],
      protocolInfo: {
        name: 'Bonzo Finance',
        network: 'Hedera Mainnet',
        lendingPool: BONZO_TRANSACTION_CONFIG.LENDING_POOL_ADDRESS,
        tokenContract: tokenConfig.tokenId,
        documentation: 'https://docs.bonzo.finance/',
      },
    };

    return JSON.stringify(response, null, 2);

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
    console.error('❌ Bonzo approval failed:', error);

    const errorResponse = {
      success: false,
      operation: 'bonzo_approve',
      error: errorMessage,
      timestamp: new Date().toISOString(),
      parameters: params,
      troubleshooting: {
        commonCauses: [
          'Insufficient account permissions',
          'Token not associated with account',
          'Network connectivity issues',
          'Invalid account ID format',
        ],
        solutions: [
          'Ensure your account owns the tokens',
          'Associate the token with your account first',
          'Check your account ID format (0.0.xxxxx)',
          'Try again with a different amount',
        ],
      },
      support: {
        documentation: 'https://docs.bonzo.finance/',
        tokenInfo: 'Use token query tools to check your balances',
      },
    };

    return JSON.stringify(errorResponse, null, 2);
  }
}

export function getBonzoApprove(context: Context): Tool {
  return {
    method: 'bonzoApprove',
    name: 'bonzoApprove',
    description: getBonzoApprovePrompt,
    parameters: bonzoApproveParameters,
    execute: async (client: Client, contextParam: Context, params: BonzoApproveParams) => {
      return executeBonzoApprove(client, context, params);
    },
  };
}
