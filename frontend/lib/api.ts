"use client";

// API Configuration
const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
const API_VERSION = 'v1';

export interface ChatMessage {
  id?: string;
  message: string;
  response: string;
  toolsUsed: string[];
  timestamp: string;
  success: boolean;
  errorMessage?: string;
}

export interface ChatRequest {
  message: string;
  userAddress: string;
  sessionId?: string;
  context?: Record<string, any>;
}

export interface ChatResponse {
  success: boolean;
  sessionId: string;
  messageId: string;
  response: string;
  toolsUsed: string[];
  timestamp: string;
  metadata?: Record<string, any>;
  bytes?: any; // Transaction bytes for signing
}

export interface SessionRequest {
  userAddress: string;
  metadata?: Record<string, any>;
}

export interface SessionResponse {
  success: boolean;
  session: {
    sessionId: string;
    userAddress: string;
    metadata: Record<string, any>;
    createdAt: string;
  };
}

export interface Tool {
  name: string;
  description: string;
}

export interface ToolsResponse {
  success: boolean;
  tools: Tool[];
  count: number;
}

export interface ChatHistoryMessage {
  id: string;
  message: string;
  response: string;
  toolsUsed: string[];
  timestamp: string;
  success: boolean;
  errorMessage?: string;
}

export interface ChatHistoryResponse {
  success: boolean;
  sessionId?: string;
  history: ChatHistoryMessage[];
  total: number;
}

export interface UserChatHistoryResponse {
  success: boolean;
  userAddress: string;
  sessions: Array<{
    sessionId: string;
    metadata: Record<string, any>;
    createdAt: string;
    updatedAt: string;
  }>;
  history: Array<ChatHistoryMessage & { sessionId: string }>;
  total: number;
}

export interface HealthResponse {
  success: boolean;
  timestamp: string;
  agent: {
    status: string;
    details: Record<string, any>;
  };
  database: {
    connected: boolean;
    stats: Record<string, any>;
  };
  server: {
    uptime: number;
    memory: Record<string, any>;
    version: string;
  };
}

class ApiClient {
  private baseUrl: string;

  constructor() {
    this.baseUrl = `${API_BASE_URL}/api/${API_VERSION}`;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    
    const config: RequestInit = {
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        const error = await response.json().catch(() => ({
          error: 'Network error',
          message: `HTTP ${response.status}: ${response.statusText}`,
        }));
        throw new Error(error.message || `API request failed: ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`API request failed for ${endpoint}:`, error);
      throw error;
    }
  }

  // Chat endpoints
  async sendMessage(request: ChatRequest): Promise<ChatResponse> {
    return this.request<ChatResponse>('/chat', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async createSession(request: SessionRequest): Promise<SessionResponse> {
    return this.request<SessionResponse>('/chat/sessions', {
      method: 'POST',
      body: JSON.stringify(request),
    });
  }

  async getSession(sessionId: string): Promise<SessionResponse> {
    return this.request<SessionResponse>(`/chat/sessions/${sessionId}`);
  }

  async getChatHistory(sessionId: string, limit: number = 50): Promise<{
    success: boolean;
    sessionId: string;
    history: ChatMessage[];
    total: number;
  }> {
    return this.request(`/chat/sessions/${sessionId}/history?limit=${limit}`);
  }

  async getUserChatHistory(userAddress: string, limit: number = 100): Promise<UserChatHistoryResponse> {
    return this.request(`/chat/users/${userAddress}/history?limit=${limit}`);
  }

  // Tools endpoint
  async getAvailableTools(): Promise<ToolsResponse> {
    return this.request<ToolsResponse>('/chat/tools');
  }

  // Health check
  async getHealth(): Promise<HealthResponse> {
    return this.request<HealthResponse>('/chat/health');
  }

  // User preferences
  async savePreferences(userAddress: string, preferences: Record<string, any>): Promise<{
    success: boolean;
    message: string;
    userAddress: string;
    preferences: Record<string, any>;
  }> {
    return this.request('/chat/users/preferences', {
      method: 'POST',
      body: JSON.stringify({ userAddress, preferences }),
    });
  }

  async getPreferences(userAddress: string): Promise<{
    success: boolean;
    userAddress: string;
    preferences: Record<string, any>;
  }> {
    return this.request(`/chat/users/${userAddress}/preferences`);
  }
}

export const apiClient = new ApiClient();
