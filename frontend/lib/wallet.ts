"use client";

import {
  HederaSessionEvent,
  HederaJsonRpcMethod,
  DAppConnector,
  HederaChainId,
} from '@hashgraph/hedera-wallet-connect';
import { LedgerId, AccountId } from '@hashgraph/sdk';

// WalletConnect Project ID - you'll need to get this from https://cloud.walletconnect.com/
const PROJECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID || 'your_project_id_here';

const metadata = {
  name: 'Hedera Agent Kit',
  description: 'AI-powered blockchain assistant for Hedera with DeFi integration',
  url: typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000',
  icons: ['https://avatars.githubusercontent.com/u/31002956'],
};

export class WalletService {
  private dAppConnector: DAppConnector | null = null;
  private isInitialized = false;
  private selectedNetwork: string = 'testnet'; // User-selected network

  async initialize(): Promise<DAppConnector> {
    if (this.dAppConnector && this.isInitialized) {
      return this.dAppConnector;
    }

    try {
      this.dAppConnector = new DAppConnector(
        metadata,
        LedgerId.TESTNET, // Use MAINNET for production
        PROJECT_ID,
        Object.values(HederaJsonRpcMethod),
        [HederaSessionEvent.ChainChanged, HederaSessionEvent.AccountsChanged],
        [HederaChainId.Mainnet, HederaChainId.Testnet],
      );

      await this.dAppConnector.init({ logger: 'error' });
      this.isInitialized = true;
      
      return this.dAppConnector;
    } catch (error) {
      console.error('Failed to initialize wallet connector:', error);
      throw error;
    }
  }

  async connect(): Promise<{ accountId: string; topic: string }> {
    if (!this.dAppConnector) {
      await this.initialize();
    }

    try {
      const session = await this.dAppConnector!.openModal();
      const signers = this.dAppConnector!.signers;
      
      if (signers.length > 0) {
        const signer = signers[0];
        return {
          accountId: signer.getAccountId().toString(),
          topic: signer.topic,
        };
      }
      
      throw new Error('No signers available after connection');
    } catch (error) {
      console.error('Failed to connect wallet:', error);
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.dAppConnector) {
      try {
        await this.dAppConnector.disconnectAll();
      } catch (error) {
        console.error('Failed to disconnect wallet:', error);
        throw error;
      }
    }
  }

  getConnectedAccount(): string | null {
    if (this.dAppConnector && this.dAppConnector.signers.length > 0) {
      return this.dAppConnector.signers[0].getAccountId().toString();
    }
    return null;
  }

  isConnected(): boolean {
    return this.dAppConnector ? this.dAppConnector.signers.length > 0 : false;
  }

  getNetwork(): string {
    return this.selectedNetwork;
  }

  setNetwork(network: string): void {
    this.selectedNetwork = network;
    console.log('Network set to:', network);
  }

  async signAndExecuteTransaction(transactionBytes: string): Promise<any> {
    if (!this.dAppConnector || !this.isConnected()) {
      throw new Error('Wallet not connected');
    }

    const signer = this.dAppConnector.signers[0];
    const signerAccountId = `hedera:${this.selectedNetwork}:${signer.getAccountId().toString()}`;

    // Based on the DAppSigner implementation, transactionList should be a string
    return await this.dAppConnector.signAndExecuteTransaction({
      signerAccountId,
      transactionList: transactionBytes,
    } as any);
  }

  async signTransaction(transactionBytes: string): Promise<any> {
    if (!this.dAppConnector || !this.isConnected()) {
      throw new Error('Wallet not connected');
    }

    const signer = this.dAppConnector.signers[0];
    const signerAccountId = `hedera:${this.selectedNetwork}:${signer.getAccountId().toString()}`;

    // Sign transaction without executing
    return await this.dAppConnector.signTransaction({
      signerAccountId,
      transactionBody: transactionBytes,
    } as any);
  }

  getDAppConnector(): DAppConnector | null {
    return this.dAppConnector;
  }
}

export const walletService = new WalletService();
