/**
 * Bonzo Finance Transaction Client
 * Handles deposit, withdraw, and approval operations for Bonzo Finance lending protocol
 */

import { z } from 'zod';
import { 
  Client, 
  TokenAssociateTransaction, 
  ContractExecuteTransaction, 
  ContractFunctionParameters, 
  Hbar, 
  AccountId, 
  ContractId, 
  AccountAllowanceApproveTransaction, 
  TokenId,
  TransferTransaction
} from '@hashgraph/sdk';
import Long from 'long';

// Bonzo Finance Protocol Configuration
export const BONZO_TRANSACTION_CONFIG = {
  LENDING_POOL_ADDRESS: '0x236897c518996163E7b313aD21D1C9fCC7BA1afc',
  LENDING_POOL_CONTRACT_ID: '0.0.5043210',
  WHBAR_TOKEN_ID: '0.0.1456986',
  WHBAR_ADDRESS: '0x0000000000000000000000000000000000163b5a',
  NETWORK: 'mainnet',
  GAS_LIMIT: 1000000,
  SUPPORTED_TOKENS: {
    HBAR: {
      symbol: 'HBAR',
      wrappedSymbol: 'WHBAR',
      tokenId: '0.0.1456986',
      address: '0x0000000000000000000000000000000000163b5a',
      decimals: 8,
      isNativeHbar: true,
    },
    SAUCE: {
      symbol: 'SAUCE',
      tokenId: '0.0.731861',
      address: '0x00000000000000000000000000000000000b2ca5',
      decimals: 6,
      isNativeHbar: false,
    },
    USDC: {
      symbol: 'USDC',
      tokenId: '0.0.456858',
      address: '0x000000000000000000000000000000000006f89a',
      decimals: 6,
      isNativeHbar: false,
    },
  },
} as const;

export const BONZO_OPERATIONS = {
  DEPOSIT: 'deposit',
  WITHDRAW: 'withdraw',
  APPROVE: 'approve',
  ASSOCIATE: 'associate',
} as const;

export type BonzoSupportedToken = keyof typeof BONZO_TRANSACTION_CONFIG.SUPPORTED_TOKENS;
export type BonzoOperation = typeof BONZO_OPERATIONS[keyof typeof BONZO_OPERATIONS];

interface TransactionResult {
  success: boolean;
  transactionId?: string;
  bytes?: Uint8Array;
  message: string;
  operation: string;
  metadata?: Record<string, any>;
  error?: string;
}

interface BonzoTransactionParams {
  token: BonzoSupportedToken;
  amount: number;
  userAccountId?: string;
  operation: BonzoOperation;
}

class BonzoTransactionClient {
  private config = BONZO_TRANSACTION_CONFIG;

  /**
   * Get token configuration by symbol
   */
  getTokenConfig(token: BonzoSupportedToken) {
    const tokenConfig = this.config.SUPPORTED_TOKENS[token];
    if (!tokenConfig) {
      throw new Error(`Unsupported token: ${token}`);
    }
    return tokenConfig;
  }

  /**
   * Convert token amount to base units (considering decimals)
   * Uses the same approach as Hedron
   */
  convertToBaseUnits(amount: number, decimals: number): string {
    const multiplier = Math.pow(10, decimals);
    const baseUnits = Math.floor(amount * multiplier);
    return baseUnits.toString();
  }

  /**
   * Get user's EVM address from Mirror Node
   */
  async getUserEvmAddress(accountId: string): Promise<string> {
    try {
      const mirrorNodeUrl = 'https://mainnet-public.mirrornode.hedera.com';
      const response = await fetch(`${mirrorNodeUrl}/api/v1/accounts/${accountId}`);
      
      if (!response.ok) {
        throw new Error(`Mirror Node API error: ${response.status}`);
      }
      
      const data = await response.json();
      
      // Prefer EVM address alias, fallback to account number alias
      if (data.evm_address && data.evm_address !== '0x0000000000000000000000000000000000000000') {
        return data.evm_address;
      }
      
      // Convert account ID to EVM format (account number alias)
      const accountNum = accountId.split('.')[2];
      return `0x${'0'.repeat(40 - accountNum.length)}${accountNum}`;
      
    } catch (error) {
      console.warn(`Failed to get EVM address for ${accountId}, using fallback`);
      const accountNum = accountId.split('.')[2];
      return `0x${'0'.repeat(40 - accountNum.length)}${accountNum}`;
    }
  }

  /**
   * Associate token with user account
   */
  async associateToken(
    client: Client, 
    params: { tokenId: string; userAccountId: string }
  ): Promise<TransactionResult> {
    try {
      console.log(`🔗 Associating token ${params.tokenId} with account ${params.userAccountId}`);

      const transaction = new TokenAssociateTransaction()
        .setAccountId(params.userAccountId)
        .setTokenIds([params.tokenId]);

      const response = await transaction.execute(client);
      const receipt = await response.getReceipt(client);

      return {
        success: true,
        transactionId: response.transactionId.toString(),
        message: `Token ${params.tokenId} associated successfully`,
        operation: BONZO_OPERATIONS.ASSOCIATE,
        metadata: {
          tokenId: params.tokenId,
          accountId: params.userAccountId,
          status: receipt.status.toString(),
        },
      };

    } catch (error) {
      return {
        success: false,
        message: `Token association failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operation: BONZO_OPERATIONS.ASSOCIATE,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Approve token allowance for Bonzo lending pool
   */
  async approveToken(
    client: Client,
    params: { 
      tokenId: string; 
      userAccountId: string; 
      amount: string;
      tokenSymbol: string;
    }
  ): Promise<TransactionResult> {
    try {
      console.log(`✅ Approving ${params.amount} ${params.tokenSymbol} for Bonzo lending pool`);

      const transaction = new AccountAllowanceApproveTransaction()
        .approveTokenAllowance(
          TokenId.fromString(params.tokenId),
          params.userAccountId,
          this.config.LENDING_POOL_CONTRACT_ID,
          params.amount // Use string directly - should work like addUint256
        );

      const response = await transaction.execute(client);
      const receipt = await response.getReceipt(client);

      return {
        success: true,
        transactionId: response.transactionId.toString(),
        message: `${params.tokenSymbol} approval completed successfully`,
        operation: BONZO_OPERATIONS.APPROVE,
        metadata: {
          tokenId: params.tokenId,
          amount: params.amount,
          spender: this.config.LENDING_POOL_CONTRACT_ID,
          status: receipt.status.toString(),
        },
      };

    } catch (error) {
      return {
        success: false,
        message: `Token approval failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operation: BONZO_OPERATIONS.APPROVE,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Deposit tokens into Bonzo Finance
   */
  async depositToken(
    client: Client,
    params: BonzoTransactionParams & { userAccountId: string }
  ): Promise<TransactionResult> {
    try {
      const tokenConfig = this.getTokenConfig(params.token);
      
      console.log(`💰 Depositing ${params.amount} ${tokenConfig.symbol} to Bonzo Finance`);
      console.log(`🔧 Token config:`, { 
        symbol: tokenConfig.symbol, 
        decimals: tokenConfig.decimals, 
        isNativeHbar: tokenConfig.isNativeHbar 
      });
      
      const amountInBaseUnits = this.convertToBaseUnits(params.amount, tokenConfig.decimals);
      console.log(`🔢 Amount conversion: ${params.amount} ${tokenConfig.symbol} = ${amountInBaseUnits} base units`);

      // Get user's EVM address
      const onBehalfOfAddress = await this.getUserEvmAddress(params.userAccountId);
      console.log(`👤 User EVM address: ${onBehalfOfAddress}`);

      // Prepare contract function parameters (using string approach - works!)
      const functionParameters = new ContractFunctionParameters()
        .addAddress(tokenConfig.address)
        .addUint256(amountInBaseUnits) // String works directly with addUint256
        .addAddress(onBehalfOfAddress)
        .addUint16(0); // referralCode

      const contractId = ContractId.fromString(this.config.LENDING_POOL_CONTRACT_ID);
      
      const transaction = new ContractExecuteTransaction()
        .setContractId(contractId)
        .setGas(this.config.GAS_LIMIT)
        .setFunction('deposit', functionParameters);

      // Only set payable amount for native HBAR (wrapped to WHBAR)
      if (tokenConfig.isNativeHbar) {
        transaction.setPayableAmount(Hbar.fromTinybars(Long.fromString(amountInBaseUnits)));
        console.log(`💸 Setting payable amount: ${params.amount} HBAR (native token)`);
      } else {
        console.log(`🔗 ERC-20 token transfer: ${params.amount} ${tokenConfig.symbol}`);
      }

      const response = await transaction.execute(client);
      const receipt = await response.getReceipt(client);

      return {
        success: true,
        transactionId: response.transactionId.toString(),
        message: `Successfully deposited ${params.amount} ${tokenConfig.symbol} to Bonzo Finance`,
        operation: BONZO_OPERATIONS.DEPOSIT,
        metadata: {
          token: tokenConfig.symbol,
          amount: params.amount,
          amountInBaseUnits,
          userAddress: onBehalfOfAddress,
          status: receipt.status.toString(),
          aTokenReceived: `a${tokenConfig.wrappedSymbol || tokenConfig.symbol}`,
        },
      };

    } catch (error) {
      return {
        success: false,
        message: `Deposit failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operation: BONZO_OPERATIONS.DEPOSIT,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Withdraw tokens from Bonzo Finance
   */
  async withdrawToken(
    client: Client,
    params: BonzoTransactionParams & { userAccountId: string }
  ): Promise<TransactionResult> {
    try {
      const tokenConfig = this.getTokenConfig(params.token);
      const amountInBaseUnits = this.convertToBaseUnits(params.amount, tokenConfig.decimals);
      
      console.log(`💸 Withdrawing ${params.amount} ${tokenConfig.symbol} from Bonzo Finance`);

      // Get user's EVM address
      const toAddress = await this.getUserEvmAddress(params.userAccountId);

      // Prepare contract function parameters (using string approach - works!)
      const functionParameters = new ContractFunctionParameters()
        .addAddress(tokenConfig.address)
        .addUint256(amountInBaseUnits) // String works directly with addUint256
        .addAddress(toAddress);

      const contractId = ContractId.fromString(this.config.LENDING_POOL_CONTRACT_ID);
      
      const transaction = new ContractExecuteTransaction()
        .setContractId(contractId)
        .setGas(this.config.GAS_LIMIT)
        .setFunction('withdraw', functionParameters);

      const response = await transaction.execute(client);
      const receipt = await response.getReceipt(client);

      return {
        success: true,
        transactionId: response.transactionId.toString(),
        message: `Successfully withdrew ${params.amount} ${tokenConfig.symbol} from Bonzo Finance`,
        operation: BONZO_OPERATIONS.WITHDRAW,
        metadata: {
          token: tokenConfig.symbol,
          amount: params.amount,
          amountInBaseUnits,
          userAddress: toAddress,
          status: receipt.status.toString(),
          aTokenBurned: `a${tokenConfig.wrappedSymbol || tokenConfig.symbol}`,
        },
      };

    } catch (error) {
      return {
        success: false,
        message: `Withdrawal failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operation: BONZO_OPERATIONS.WITHDRAW,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Complete deposit flow (associate + approve + deposit)
   */
  async completeDepositFlow(
    client: Client,
    params: BonzoTransactionParams & { 
      userAccountId: string;
      skipAssociation?: boolean;
      skipApproval?: boolean;
    }
  ): Promise<TransactionResult[]> {
    const results: TransactionResult[] = [];
    const tokenConfig = this.getTokenConfig(params.token);
    const amountInBaseUnits = this.convertToBaseUnits(params.amount, tokenConfig.decimals);

    try {
      // Step 1: Associate token (if needed and not native HBAR)
      if (!params.skipAssociation && !tokenConfig.isNativeHbar) {
        console.log(`🔗 Step 1: Associating ${tokenConfig.symbol} token`);
        const associateResult = await this.associateToken(client, {
          tokenId: tokenConfig.tokenId,
          userAccountId: params.userAccountId,
        });
        results.push(associateResult);

        if (!associateResult.success) {
          console.warn('Association failed, continuing anyway (token might already be associated)');
        }
      }

      // Step 2: Approve token allowance (if needed and not native HBAR)
      if (!params.skipApproval && !tokenConfig.isNativeHbar) {
        console.log(`✅ Step 2: Approving ${tokenConfig.symbol} allowance`);
        const approveResult = await this.approveToken(client, {
          tokenId: tokenConfig.tokenId,
          userAccountId: params.userAccountId,
          amount: amountInBaseUnits,
          tokenSymbol: tokenConfig.symbol,
        });
        results.push(approveResult);

        if (!approveResult.success) {
          throw new Error(`Approval failed: ${approveResult.error}`);
        }
      }

      // Step 3: Deposit tokens
      console.log(`💰 Step 3: Depositing ${params.amount} ${tokenConfig.symbol}`);
      const depositResult = await this.depositToken(client, params);
      results.push(depositResult);

      return results;

    } catch (error) {
      const errorResult: TransactionResult = {
        success: false,
        message: `Complete deposit flow failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
        operation: 'complete_deposit_flow',
        error: error instanceof Error ? error.message : 'Unknown error',
      };
      results.push(errorResult);
      return results;
    }
  }
}

// Export singleton instance
export const bonzoTransactionClient = new BonzoTransactionClient();

// Parameter validation schemas
export const bonzoDepositParameters = z.object({
  token: z.enum(['HBAR', 'SAUCE', 'USDC']).describe('Token to deposit: HBAR, SAUCE, or USDC'),
  amount: z.union([z.number(), z.string()]).transform((val) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num) || num <= 0) {
      throw new Error(`Invalid amount: ${val}. Must be a positive number.`);
    }
    return num;
  }).describe('Amount of tokens to deposit (in token units, e.g., 10.5 HBAR)'),
  userAccountId: z.string().optional().describe('The account making the deposit (required for transactions)'),
  skipAssociation: z.boolean().optional().default(false).describe('Skip token association step'),
  skipApproval: z.boolean().optional().default(false).describe('Skip token approval step'),
});

export const bonzoWithdrawParameters = z.object({
  token: z.enum(['HBAR', 'SAUCE', 'USDC']).describe('Token to withdraw: HBAR, SAUCE, or USDC'),
  amount: z.union([z.number(), z.string()]).transform((val) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num) || num <= 0) {
      throw new Error(`Invalid amount: ${val}. Must be a positive number.`);
    }
    return num;
  }).describe('Amount of tokens to withdraw (in token units)'),
  userAccountId: z.string().optional().describe('The account making the withdrawal (required for transactions)'),
});

export const bonzoApproveParameters = z.object({
  token: z.enum(['HBAR', 'SAUCE', 'USDC']).describe('Token to approve: HBAR, SAUCE, or USDC'),
  amount: z.union([z.number(), z.string()]).transform((val) => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    if (isNaN(num) || num <= 0) {
      throw new Error(`Invalid amount: ${val}. Must be a positive number.`);
    }
    return num;
  }).describe('Amount of tokens to approve (in token units)'),
  userAccountId: z.string().optional().describe('The account making the approval (required for transactions)'),
});

export type BonzoDepositParams = z.infer<typeof bonzoDepositParameters>;
export type BonzoWithdrawParams = z.infer<typeof bonzoWithdrawParameters>;
export type BonzoApproveParams = z.infer<typeof bonzoApproveParameters>;
