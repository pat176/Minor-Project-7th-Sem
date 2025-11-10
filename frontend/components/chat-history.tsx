"use client";

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiClient, ChatHistoryMessage, UserChatHistoryResponse } from '@/lib/api';
import { History, MessageSquare, Clock, ChevronRight, Trash2 } from 'lucide-react';

interface ChatHistoryProps {
  userAddress: string;
  currentSessionId?: string;
  onSessionSelect: (sessionId: string, messages: ChatHistoryMessage[]) => void;
}

interface SessionGroup {
  sessionId: string;
  messages: ChatHistoryMessage[];
  lastMessage: ChatHistoryMessage;
  messageCount: number;
}

export function ChatHistory({ userAddress, currentSessionId, onSessionSelect }: ChatHistoryProps) {
  const [sessions, setSessions] = useState<SessionGroup[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userAddress) {
      loadChatHistory();
    }
  }, [userAddress]);

  const loadChatHistory = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await apiClient.getUserChatHistory(userAddress, 100);
      
      if (response.success) {
        // Group messages by actual sessionId
        const sessionMap = new Map<string, (ChatHistoryMessage & { sessionId: string })[]>();
        
        response.history.forEach(message => {
          const sessionId = message.sessionId;
          
          if (!sessionMap.has(sessionId)) {
            sessionMap.set(sessionId, []);
          }
          sessionMap.get(sessionId)!.push(message);
        });

        // Convert to SessionGroup array and sort by last message timestamp
        const sessionGroups: SessionGroup[] = Array.from(sessionMap.entries()).map(([sessionId, messages]) => {
          const sortedMessages = messages.sort((a, b) => 
            new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
          );
          
          return {
            sessionId, // Use actual session ID
            messages: sortedMessages.map(msg => ({
              id: msg.id || "",
              message: msg.message,
              response: msg.response,
              toolsUsed: msg.toolsUsed,
              timestamp: msg.timestamp,
              success: msg.success,
              errorMessage: msg.errorMessage,
            })),
            lastMessage: {
              id: sortedMessages[0].id || "",
              message: sortedMessages[0].message,
              response: sortedMessages[0].response,
              toolsUsed: sortedMessages[0].toolsUsed,
              timestamp: sortedMessages[0].timestamp,
              success: sortedMessages[0].success,
              errorMessage: sortedMessages[0].errorMessage,
            },
            messageCount: messages.length,
          };
        }).sort((a, b) => 
          new Date(b.lastMessage.timestamp).getTime() - new Date(a.lastMessage.timestamp).getTime()
        );

        setSessions(sessionGroups);
      }
    } catch (error) {
      console.error('Failed to load chat history:', error);
      setError(error instanceof Error ? error.message : 'Failed to load chat history');
    } finally {
      setIsLoading(false);
    }
  };

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString([], { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const formatSessionName = (sessionId: string, timestamp: string) => {
    const date = new Date(timestamp);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    let datePrefix = '';
    if (date.toDateString() === today.toDateString()) {
      datePrefix = 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
      datePrefix = 'Yesterday';
    } else {
      datePrefix = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }

    // Show short session ID (first 8 characters)
    const shortSessionId = sessionId.substring(0, 8);
    return `${datePrefix} (${shortSessionId})`;
  };

  const truncateMessage = (message: string, maxLength: number = 50) => {
    if (message.length <= maxLength) return message;
    return message.substring(0, maxLength) + '...';
  };

  const handleSessionClick = (session: SessionGroup) => {
    onSessionSelect(session.sessionId, session.messages);
  };

  if (isLoading) {
    return (
      <Card className="w-80 h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            Chat History
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <div className="animate-pulse-custom">Loading history...</div>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-80 h-full flex flex-col">
      <CardHeader className="flex-shrink-0">
        <CardTitle className="flex items-center gap-2">
          <History className="h-5 w-5" />
          Chat History
        </CardTitle>
      </CardHeader>
      
      <CardContent className="flex-1 overflow-y-auto p-0">
        {error && (
          <div className="p-4 text-destructive text-sm">
            {error}
          </div>
        )}
        
        {sessions.length === 0 && !error ? (
          <div className="p-4 text-center text-muted-foreground">
            <MessageSquare className="h-8 w-8 mx-auto mb-2 opacity-50" />
            <p className="text-sm">No chat history yet</p>
            <p className="text-xs">Start a conversation to see it here</p>
          </div>
        ) : (
          <div className="space-y-1">
            {sessions.map((session) => (
              <button
                key={session.sessionId}
                onClick={() => handleSessionClick(session)}
                className={`w-full text-left p-3 hover:bg-muted/50 transition-colors border-b border-border/50 ${
                  currentSessionId === session.sessionId ? 'bg-muted' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <MessageSquare className="h-3 w-3 text-muted-foreground flex-shrink-0" />
                      <span className="text-xs font-medium text-foreground">
                        {formatSessionName(session.sessionId, session.lastMessage.timestamp)}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        ({session.messageCount} message{session.messageCount !== 1 ? 's' : ''})
                      </span>
                    </div>
                    <p className="text-sm font-medium truncate">
                      {truncateMessage(session.lastMessage.message)}
                    </p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {truncateMessage(session.lastMessage.response, 40)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1 flex-shrink-0">
                    <span className="text-xs text-muted-foreground">
                      {formatTimestamp(session.lastMessage.timestamp)}
                    </span>
                    <ChevronRight className="h-3 w-3 text-muted-foreground" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
      
      {sessions.length > 0 && (
        <div className="flex-shrink-0 p-4 border-t">
          <Button
            variant="outline"
            size="sm"
            onClick={loadChatHistory}
            className="w-full"
          >
            <History className="h-4 w-4 mr-2" />
            Refresh History
          </Button>
        </div>
      )}
    </Card>
  );
}
