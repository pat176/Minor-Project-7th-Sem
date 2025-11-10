"use client";

import { useState, useRef, useEffect } from 'react';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { apiClient, ChatMessage, ChatResponse } from '@/lib/api';
import { walletService } from '@/lib/wallet';
import { Send, Bot, User, AlertCircle, CheckCircle, Clock, Zap } from 'lucide-react';

interface ChatInterfaceProps {
  userAddress: string;
  initialSessionId?: string;
  initialMessages?: Array<{
    id: string;
    message: string;
    response: string;
    toolsUsed: string[];
    timestamp: string;
    success: boolean;
    errorMessage?: string;
  }>;
  isWalletConnected?: boolean;
  onConnectWallet?: (accountId: string) => void;
}

export function ChatInterface({ userAddress, initialSessionId, initialMessages, isWalletConnected = false, onConnectWallet }: ChatInterfaceProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [currentSessionId, setCurrentSessionId] = useState<string | undefined>(initialSessionId);
  const [error, setError] = useState<string | null>(null);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  // Load initial messages when provided
  useEffect(() => {
    if (initialMessages && initialMessages.length > 0) {
      const convertedMessages: ChatMessage[] = initialMessages.map(msg => ({
        id: msg.id,
        message: msg.message,
        response: msg.response,
        toolsUsed: msg.toolsUsed,
        timestamp: msg.timestamp,
        success: msg.success,
        errorMessage: msg.errorMessage,
      }));
      setMessages(convertedMessages);
    } else if (!initialSessionId) {
      // Clear messages if no initial session
      setMessages([]);
    }
  }, [initialMessages, initialSessionId]);

  // Update session ID when it changes
  useEffect(() => {
    setCurrentSessionId(initialSessionId);
  }, [initialSessionId]);

  // Load chat history if sessionId is provided (only if no initial messages)
  useEffect(() => {
    if (currentSessionId && (!initialMessages || initialMessages.length === 0)) {
      loadChatHistory(currentSessionId);
    }
  }, [currentSessionId, initialMessages]);

  const loadChatHistory = async (sessionId: string) => {
    try {
      const response = await apiClient.getChatHistory(sessionId);
      if (response.success) {
        const convertedMessages: ChatMessage[] = response.history.map(msg => ({
          id: msg.id,
          message: msg.message,
          response: msg.response,
          toolsUsed: msg.toolsUsed,
          timestamp: msg.timestamp,
          success: msg.success,
          errorMessage: msg.errorMessage,
        }));
        setMessages(convertedMessages);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
    }
  };

  const handleSendMessage = async () => {
    if (!inputValue.trim() || isLoading) return;

    // Check if wallet is connected
    if (!isWalletConnected) {
      setShowConnectModal(true);
      return;
    }

    const userMessage = inputValue.trim();
    setInputValue('');
    setIsLoading(true);
    setError(null);

    // Add user message to the chat immediately
    const tempUserMessage: ChatMessage = {
      message: userMessage,
      response: 'Thinking...',
      toolsUsed: [],
      timestamp: new Date().toISOString(),
      success: true,
    };

    setMessages(prev => [...prev, tempUserMessage]);

    try {
      // Send message to the agent - backend will create session if needed
      const response: ChatResponse = await apiClient.sendMessage({
        message: userMessage,
        userAddress,
        sessionId: currentSessionId, // Can be undefined for first message
        context: {
          source: 'web-interface',
          timestamp: new Date().toISOString(),
          walletConnected: walletService.isConnected(),
          network: walletService.getNetwork(),
        },
      });

      if (response.success) {
        // Update the temporary message with the actual response
        setMessages(prev => {
          const newMessages = [...prev];
          const lastMessage = newMessages[newMessages.length - 1];
          if (lastMessage && lastMessage.message === userMessage) {
            lastMessage.response = response.response;
            lastMessage.toolsUsed = response.toolsUsed;
            lastMessage.timestamp = response.timestamp;
            lastMessage.id = response.messageId;
          }
          return newMessages;
        });

        // Handle transaction bytes if present (for RETURN_BYTES mode)
        if (response.bytes) {
          await handleTransactionBytes(response.bytes);
        }

        // Set session ID from response (important for first message)
        if (response.sessionId && response.sessionId !== currentSessionId) {
          setCurrentSessionId(response.sessionId);
          console.log('Session ID set from response:', response.sessionId);
        }
      } else {
        throw new Error(response.response || 'Failed to send message');
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      setError(error instanceof Error ? error.message : 'Failed to send message');
      
      // Update the temporary message with error
      setMessages(prev => {
        const newMessages = [...prev];
        const lastMessage = newMessages[newMessages.length - 1];
        if (lastMessage && lastMessage.message === userMessage) {
          lastMessage.response = 'Sorry, I encountered an error while processing your request.';
          lastMessage.success = false;
          lastMessage.errorMessage = error instanceof Error ? error.message : 'Unknown error';
        }
        return newMessages;
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleTransactionBytes = async (bytes: any) => {
    try {
      if (walletService.isConnected()) {
        // Convert bytes to base64 string if needed
        let bytesString = bytes;
        if (typeof bytes === 'object' && bytes.data) {
          // Handle Uint8Array or Buffer
          if (bytes.data instanceof Array || bytes.data instanceof Uint8Array) {
            bytesString = Buffer.from(bytes.data).toString('base64');
          } else if (typeof bytes.data === 'string') {
            bytesString = bytes.data;
          }
        } else if (typeof bytes === 'object' && bytes instanceof Uint8Array) {
          bytesString = Buffer.from(bytes).toString('base64');
        } else if (typeof bytes !== 'string') {
          bytesString = JSON.stringify(bytes);
        }

        // Show transaction signing prompt
        const signingMessage: ChatMessage = {
          message: '[Transaction Signing]',
          response: 'Requesting wallet signature for transaction...',
          toolsUsed: ['wallet-signing'],
          timestamp: new Date().toISOString(),
          success: true,
        };
        
        setMessages(prev => [...prev, signingMessage]);

        // Sign and execute the transaction
        const result = await walletService.signAndExecuteTransaction(bytesString);
        
        // Add transaction result message
        const txResultMessage: ChatMessage = {
          message: '[Transaction Completed]',
          response: `✅ Transaction executed successfully!\n\nTransaction ID: ${result.transactionId || result.transactionHash || 'N/A'}\nStatus: ${result.receipt?.status || result.status || 'Success'}`,
          toolsUsed: ['wallet-execution'],
          timestamp: new Date().toISOString(),
          success: true,
        };
        
        setMessages(prev => [...prev, txResultMessage]);
      } else {
        // Show transaction bytes for manual signing
        const displayBytes = typeof bytes === 'string' ? bytes : 
                           typeof bytes === 'object' && bytes.data ? 
                           (Buffer.isBuffer(bytes.data) ? bytes.data.toString('base64') : JSON.stringify(bytes.data)) :
                           JSON.stringify(bytes);

        const txBytesMessage: ChatMessage = {
          message: '[Transaction Ready for Signing]',
          response: `🔐 Transaction prepared for signing:\n\n**Transaction Bytes (Base64):**\n\`\`\`\n${displayBytes}\n\`\`\`\n\n**Instructions:**\n1. Copy the transaction bytes above\n2. Import them into your Hedera wallet\n3. Sign and submit the transaction\n\n**Note:** Connect your wallet for automatic signing.`,
          toolsUsed: ['transaction-preparation'],
          timestamp: new Date().toISOString(),
          success: true,
        };
        
        setMessages(prev => [...prev, txBytesMessage]);
      }
    } catch (error) {
      console.error('Failed to handle transaction bytes:', error);
      const errorMessage: ChatMessage = {
        message: '[Transaction Error]',
        response: `❌ Failed to process transaction: ${error instanceof Error ? error.message : 'Unknown error'}\n\nPlease try again or check your wallet connection.`,
        toolsUsed: ['wallet-error'],
        timestamp: new Date().toISOString(),
        success: false,
      };
      
      setMessages(prev => [...prev, errorMessage]);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatTimestamp = (timestamp: string) => {
    return new Date(timestamp).toLocaleTimeString([], { 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  };

  return (
    <Card className="w-full max-w-4xl h-[600px] flex flex-col">
      <CardHeader className="flex-shrink-0">
        <CardTitle className="flex items-center gap-2">
          <Bot className="h-5 w-5" />
          {currentSessionId && (
            <span className="text-xs text-muted-foreground font-normal">
              Session: {currentSessionId.slice(0, 8)}...
            </span>
          )}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="flex-1 flex flex-col p-0 min-h-0">
        {/* Messages area */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 min-h-0">
          {messages.length === 0 ? (
            <div className="text-center text-muted-foreground py-8">
              <Bot className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p className="text-lg font-medium mb-2">Welcome</p>
              <p className="text-sm">
                {isWalletConnected ? (
                  <>Ask me anything about Hedera, DeFi operations, or blockchain transactions.</>
                ) : (
                  <>Connect your wallet to start interacting with the AI agent and perform blockchain operations.</>
                )}
              </p>
              {isWalletConnected && (
                <div className="mt-4 text-xs">
                  <p>Try asking:</p>
                  <ul className="mt-2 space-y-1">
                    <li>"What's my HBAR balance?"</li>
                    <li>"Show me Bonzo Finance lending rates"</li>
                    <li>"Create a new token"</li>
                  </ul>
                </div>
              )}
            </div>
          ) : (
            messages.map((message, index) => (
              <div key={index} className="space-y-4">
                {/* User message */}
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                    <User className="h-4 w-4 text-primary-foreground" />
                  </div>
                  <div className="flex-1">
                    <div className="bg-muted rounded-lg p-3">
                      <p className="text-sm">{message.message}</p>
                    </div>
                    <p className="text-xs text-muted-foreground mt-1">
                      {formatTimestamp(message.timestamp)}
                    </p>
                  </div>
                </div>

                {/* Agent response */}
                {message.response && (
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                      <Bot className="h-4 w-4 text-secondary-foreground" />
                    </div>
                    <div className="flex-1">
                      <div className={`rounded-lg p-3 ${message.success ? 'bg-card border' : 'bg-destructive/10 border border-destructive/20'}`}>
                        <pre className="text-sm whitespace-pre-wrap font-sans">
                          {message.response}
                        </pre>
                        
                        {/* Tools used */}
                        {message.toolsUsed.length > 0 && (
                          <div className="mt-3 pt-2 border-t border-border">
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Zap className="h-3 w-3" />
                              Tools used: {message.toolsUsed.join(', ')}
                            </div>
                          </div>
                        )}

                        {/* Status indicator */}
                        <div className="flex items-center gap-2 mt-2">
                          {message.success ? (
                            <CheckCircle className="h-3 w-3 text-green-500" />
                          ) : (
                            <AlertCircle className="h-3 w-3 text-destructive" />
                          )}
                          <span className="text-xs text-muted-foreground">
                            {message.success ? 'Completed' : 'Failed'}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {/* Loading indicator */}
          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="flex-shrink-0 w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                <Bot className="h-4 w-4 text-secondary-foreground" />
              </div>
              <div className="flex-1">
                <div className="bg-card border rounded-lg p-3">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 animate-pulse-custom" />
                    <span className="text-sm">Processing your request...</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Error display */}
        {error && (
          <div className="flex-shrink-0 px-4 py-2 bg-destructive/10 border-t border-destructive/20">
            <div className="flex items-center gap-2 text-destructive text-sm">
              <AlertCircle className="h-4 w-4" />
              {error}
            </div>
          </div>
        )}

        {/* Input area */}
        <div className="flex-shrink-0 p-4 border-t">
          <div className="flex gap-2">
            <Input
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              onKeyPress={handleKeyPress}
              placeholder="Ask me anything about Hedera or DeFi..."
              disabled={isLoading}
              className="flex-1"
            />
            <Button
              onClick={handleSendMessage}
              disabled={isLoading || !inputValue.trim()}
              size="icon"
            >
              <Send className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>

      {/* Connect Wallet Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-background border rounded-lg p-6 max-w-md w-full mx-4">
            <div className="text-center space-y-4">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <Bot className="h-6 w-6 text-primary" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">Connect Your Wallet</h3>
                <p className="text-sm text-muted-foreground mt-2">
                  To interact with the AI agent and perform blockchain operations, please connect your Hedera wallet first.
                </p>
              </div>
              <div className="flex gap-3 justify-center">
                <Button
                  onClick={() => setShowConnectModal(false)}
                  variant="outline"
                >
                  Cancel
                </Button>
                <Button
                  onClick={async () => {
                    try {
                      const connection = await walletService.connect();
                      if (onConnectWallet) {
                        onConnectWallet(connection.accountId);
                      }
                      setShowConnectModal(false);
                    } catch (error) {
                      console.error('Failed to connect wallet:', error);
                      setError(error instanceof Error ? error.message : 'Failed to connect wallet');
                    }
                  }}
                >
                  Connect Wallet
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
