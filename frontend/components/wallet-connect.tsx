"use client";

import { useState, useEffect } from 'react';
import { Button } from './ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { walletService } from '@/lib/wallet';
import { Wallet, LogOut, AlertCircle } from 'lucide-react';

interface WalletConnectProps {
  onConnect: (accountId: string) => void;
  onDisconnect: () => void;
}

export function WalletConnect({ onConnect, onDisconnect }: WalletConnectProps) {
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  const [accountId, setAccountId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Check if wallet is already connected
    const checkConnection = async () => {
      try {
        await walletService.initialize();
        const connected = walletService.isConnected();
        const account = walletService.getConnectedAccount();
        
        setIsConnected(connected);
        setAccountId(account);
        
        if (connected && account) {
          onConnect(account);
        }
      } catch (error) {
        console.error('Failed to check wallet connection:', error);
      }
    };

    checkConnection();
  }, [onConnect]);

  const handleConnect = async () => {
    setIsConnecting(true);
    setError(null);

    try {
      const connection = await walletService.connect();
      setIsConnected(true);
      setAccountId(connection.accountId);
      onConnect(connection.accountId);
    } catch (error) {
      console.error('Failed to connect wallet:', error);
      setError(error instanceof Error ? error.message : 'Failed to connect wallet');
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      await walletService.disconnect();
      setIsConnected(false);
      setAccountId(null);
      onDisconnect();
    } catch (error) {
      console.error('Failed to disconnect wallet:', error);
      setError(error instanceof Error ? error.message : 'Failed to disconnect wallet');
    }
  };

  const formatAccountId = (accountId: string) => {
    if (accountId.length > 12) {
      return `${accountId.slice(0, 6)}...${accountId.slice(-6)}`;
    }
    return accountId;
  };

  if (isConnected && accountId) {
    return (
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-2 px-3 py-2 bg-muted/50 rounded-lg">
          <div className="w-2 h-2 bg-green-500 rounded-full"></div>
          <span className="text-sm font-medium">{formatAccountId(accountId)}</span>
        </div>
        <Button
          onClick={handleDisconnect}
          variant="outline"
          size="sm"
        >
          <LogOut className="h-4 w-4 mr-1" />
          Disconnect
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <Button
        onClick={handleConnect}
        disabled={isConnecting}
        size="sm"
      >
        {isConnecting ? (
          <>
            <div className="animate-pulse-custom mr-2 h-4 w-4 rounded-full bg-current" />
            Connecting...
          </>
        ) : (
          <>
            <Wallet className="h-4 w-4 mr-2" />
            Connect Wallet
          </>
        )}
      </Button>
      
      {error && (
        <div className="flex items-center gap-1 text-destructive text-xs">
          <AlertCircle className="h-3 w-3" />
          <span className="truncate max-w-[200px]">{error}</span>
        </div>
      )}
    </div>
  );
}
