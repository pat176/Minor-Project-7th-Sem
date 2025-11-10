"use client";

import { useState, useEffect } from 'react';
import { WalletConnect } from '@/components/wallet-connect';
import { ChatInterface } from '@/components/chat-interface';
import { ChatHistory } from '@/components/chat-history';
import { NetworkSelector } from '@/components/network-selector';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { apiClient, Tool, ChatHistoryMessage } from '@/lib/api';
import { walletService } from '@/lib/wallet';
import { Bot, Zap, Shield, Activity } from 'lucide-react';

export default function Home() {
  const [connectedAccount, setConnectedAccount] = useState<string | null>(null);
  const [connectedNetwork, setConnectedNetwork] = useState<string>('testnet');
  const [availableTools, setAvailableTools] = useState<Tool[]>([]);
  const [serverStatus, setServerStatus] = useState<'healthy' | 'unhealthy' | 'unknown'>('unknown');
  const [selectedSessionId, setSelectedSessionId] = useState<string | undefined>(undefined);
  const [selectedSessionMessages, setSelectedSessionMessages] = useState<ChatHistoryMessage[]>([]);

  useEffect(() => {
    // Load available tools and server status
    loadServerInfo();
  }, []);

  const loadServerInfo = async () => {
    try {
      // Load available tools
      const toolsResponse = await apiClient.getAvailableTools();
      if (toolsResponse.success) {
        setAvailableTools(toolsResponse.tools);
      }

      // Check server health
      const healthResponse = await apiClient.getHealth();
      if (healthResponse.success) {
        setServerStatus(healthResponse.agent.status === 'healthy' ? 'healthy' : 'unhealthy');
      }
    } catch (error) {
      console.error('Failed to load server info:', error);
      setServerStatus('unhealthy');
    }
  };

  const handleConnect = (accountId: string) => {
    setConnectedAccount(accountId);
    // Update network when wallet connects
    setConnectedNetwork(walletService.getNetwork());
  };

  const handleNetworkChange = (network: string) => {
    setConnectedNetwork(network);
    walletService.setNetwork(network);
    console.log('Network changed to:', network);
  };

  const handleDisconnect = () => {
    setConnectedAccount(null);
    setConnectedNetwork('testnet'); // Reset to default
    setSelectedSessionId(undefined);
    setSelectedSessionMessages([]);
  };

  const handleSessionSelect = (sessionId: string, messages: ChatHistoryMessage[]) => {
    setSelectedSessionId(sessionId);
    setSelectedSessionMessages(messages);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b border-border bg-card/50 backdrop-blur">
        <div className="container mx-auto px-4 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-primary flex items-center justify-center">
                <Bot className="h-6 w-6 text-primary-foreground" />
              </div>
              <div>
                <h1 className="text-2xl font-bold">HashLens</h1>
                <p className="text-sm text-muted-foreground">
                  AI-powered blockchain assistant for Hedera
                </p>
              </div>
            </div>
            
            {/* Server status indicator */}
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${
                serverStatus === 'healthy' ? 'bg-green-500' : 
                serverStatus === 'unhealthy' ? 'bg-red-500' : 
                'bg-yellow-500'
              }`} />
              <span className="text-sm text-muted-foreground">
                {serverStatus === 'healthy' ? 'Online' : 
                 serverStatus === 'unhealthy' ? 'Offline' : 
                 'Connecting...'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="container mx-auto px-4 py-8">
        <div className="max-w-7xl mx-auto">
          {/* Chat interface - always visible */}
          <div className="space-y-6">
            {/* Header with wallet connection */}
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h2 className="text-2xl font-bold">Chat</h2>
                <p className="text-muted-foreground">
                  {connectedAccount ? (
                    <>Connected as {connectedAccount} on Hedera {connectedNetwork.charAt(0).toUpperCase() + connectedNetwork.slice(1)}</>
                  ) : (
                    <>Connect your wallet to start interacting with the AI agent</>
                  )}
                </p>
              </div>
              <div className="flex items-start gap-3">
                {connectedAccount && (
                  <NetworkSelector 
                    currentNetwork={connectedNetwork}
                    onNetworkChange={handleNetworkChange}
                    disabled={false}
                  />
                )}
                <WalletConnect onConnect={handleConnect} onDisconnect={handleDisconnect} />
              </div>
            </div>

            {/* Chat interface with history */}
            <div className="flex gap-6 h-[600px]">
              {/* Chat History Sidebar - only show when connected */}
              {connectedAccount && (
                <ChatHistory
                  userAddress={connectedAccount}
                  currentSessionId={selectedSessionId}
                  onSessionSelect={handleSessionSelect}
                />
              )}
              
              {/* Main Chat Interface */}
              <div className="flex-1">
                <ChatInterface 
                  userAddress={connectedAccount || ''}
                  initialSessionId={selectedSessionId}
                  initialMessages={selectedSessionMessages}
                  isWalletConnected={!!connectedAccount}
                  onConnectWallet={handleConnect}
                />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
