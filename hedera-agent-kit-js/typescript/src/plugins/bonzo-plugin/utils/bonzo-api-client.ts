/**
 * Bonzo Finance API Client
 * A modern, resilient client for interacting with Bonzo Finance lending protocol
 */

interface BonzoApiConfig {
  readonly baseUrl: string;
  readonly endpoints: Record<string, string>;
  readonly requestConfig: {
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
    cacheTimeout: number;
  };
}

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
  metadata: {
    timestamp: string;
    cached: boolean;
    source: string;
    requestId: string;
  };
}

interface CacheEntry {
  payload: any;
  createdAt: number;
  expiresAt: number;
}

// Configuration for Bonzo Finance API
const BONZO_CONFIG: BonzoApiConfig = {
  baseUrl: 'https://bonzo-data-api-eceac9d8a2aa.herokuapp.com',
  endpoints: {
    dashboard: '/dashboard',
    market: '/market',
    stats: '/stats',
    info: '/info',
    bonzo: '/bonzo',
    circulation: '/bonzo/circulation',
  },
  requestConfig: {
    timeout: 8000,
    retryAttempts: 2,
    retryDelay: 1500,
    cacheTimeout: 25000, // 25 seconds
  },
} as const;

export const BONZO_OPERATIONS = {
  DASHBOARD: 'dashboard',
  MARKET: 'market',
  STATS: 'stats',
  INFO: 'info',
  TOKEN: 'bonzo',
  CIRCULATION: 'circulation',
} as const;

class BonzoApiClient {
  private cache = new Map<string, CacheEntry>();
  private requestQueue: Array<() => Promise<any>> = [];
  private isProcessingQueue = false;
  
  /**
   * Generate a unique request ID for tracking
   */
  private generateRequestId(): string {
    return `bonzo_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Create cache key from operation and optional account ID
   */
  private createCacheKey(operation: string, accountId?: string): string {
    return accountId ? `${operation}:${accountId}` : operation;
  }

  /**
   * Check if cache entry is still valid
   */
  private isCacheValid(entry: CacheEntry): boolean {
    return Date.now() < entry.expiresAt;
  }

  /**
   * Clean up expired cache entries
   */
  private cleanExpiredCache(): void {
    const now = Date.now();
    for (const [key, entry] of this.cache.entries()) {
      if (now >= entry.expiresAt) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * Build API URL for the given operation
   */
  private buildApiUrl(operation: string, accountId?: string): string {
    const endpoint = BONZO_CONFIG.endpoints[operation];
    if (!endpoint) {
      throw new Error(`Unsupported operation: ${operation}`);
    }

    let url = `${BONZO_CONFIG.baseUrl}${endpoint}`;
    if (accountId && operation === BONZO_OPERATIONS.DASHBOARD) {
      url += `/${accountId}`;
    }

    return url;
  }

  /**
   * Execute HTTP request with timeout and retry logic
   */
  private async executeRequest(url: string, requestId: string): Promise<Response> {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), BONZO_CONFIG.requestConfig.timeout);

    try {
      const response = await fetch(url, {
        method: 'GET',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json',
          'X-Request-ID': requestId,
        },
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`API responded with status ${response.status}: ${response.statusText}`);
      }

      return response;
    } catch (error) {
      clearTimeout(timeoutId);
      throw error;
    }
  }

  /**
   * Perform API request with retry mechanism
   */
  private async performRequestWithRetry(url: string, requestId: string): Promise<any> {
    let lastError: Error;

    for (let attempt = 1; attempt <= BONZO_CONFIG.requestConfig.retryAttempts + 1; attempt++) {
      try {
        const response = await this.executeRequest(url, requestId);
        const data = await response.json();
        return data;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt <= BONZO_CONFIG.requestConfig.retryAttempts) {
          console.warn(`Request attempt ${attempt} failed, retrying in ${BONZO_CONFIG.requestConfig.retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, BONZO_CONFIG.requestConfig.retryDelay * attempt));
        }
      }
    }

    throw lastError!;
  }

  /**
   * Process request queue to handle rate limiting
   */
  private async processRequestQueue(): Promise<void> {
    if (this.isProcessingQueue || this.requestQueue.length === 0) {
      return;
    }

    this.isProcessingQueue = true;

    while (this.requestQueue.length > 0) {
      const request = this.requestQueue.shift();
      if (request) {
        try {
          await request();
        } catch (error) {
          console.error('Queued request failed:', error);
        }
        // Add small delay between requests
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    this.isProcessingQueue = false;
  }

  /**
   * Main query method
   */
  async query(operation: string, accountId?: string, useCache = true): Promise<ApiResponse> {
    const requestId = this.generateRequestId();
    const cacheKey = this.createCacheKey(operation, accountId);

    try {
      // Clean expired cache entries
      this.cleanExpiredCache();

      // Check cache first
      if (useCache) {
        const cachedEntry = this.cache.get(cacheKey);
        if (cachedEntry && this.isCacheValid(cachedEntry)) {
          return {
            success: true,
            data: cachedEntry.payload,
            metadata: {
              timestamp: new Date().toISOString(),
              cached: true,
              source: 'bonzo-cache',
              requestId,
            },
          };
        }
      }

      // Validate account ID if provided
      if (accountId && !/^0\.0\.\d+$/.test(accountId)) {
        throw new Error('Invalid Hedera account ID format. Expected: 0.0.xxxxx');
      }

      // Build URL and execute request
      const url = this.buildApiUrl(operation, accountId);
      const data = await this.performRequestWithRetry(url, requestId);

      // Cache the result
      if (useCache) {
        const now = Date.now();
        this.cache.set(cacheKey, {
          payload: data,
          createdAt: now,
          expiresAt: now + BONZO_CONFIG.requestConfig.cacheTimeout,
        });
      }

      return {
        success: true,
        data,
        metadata: {
          timestamp: new Date().toISOString(),
          cached: false,
          source: 'bonzo-api',
          requestId,
        },
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error occurred';
      
      return {
        success: false,
        error: `Bonzo API request failed: ${errorMessage}`,
        metadata: {
          timestamp: new Date().toISOString(),
          cached: false,
          source: 'bonzo-api',
          requestId,
        },
      };
    }
  }

  /**
   * Get cache statistics
   */
  getCacheInfo() {
    return {
      totalEntries: this.cache.size,
      validEntries: Array.from(this.cache.values()).filter(entry => this.isCacheValid(entry)).length,
      queueLength: this.requestQueue.length,
    };
  }

  /**
   * Clear all cached data
   */
  clearCache(): void {
    this.cache.clear();
  }
}

// Export singleton instance
export const bonzoApiClient = new BonzoApiClient();

// Convenience functions for specific operations
export const getBonzoMarketData = (useCache?: boolean) => 
  bonzoApiClient.query(BONZO_OPERATIONS.MARKET, undefined, useCache);

export const getBonzoAccountDashboard = (accountId: string, useCache?: boolean) => 
  bonzoApiClient.query(BONZO_OPERATIONS.DASHBOARD, accountId, useCache);

export const getBonzoProtocolStats = (useCache?: boolean) => 
  bonzoApiClient.query(BONZO_OPERATIONS.STATS, undefined, useCache);

export const getBonzoTokenInfo = (useCache?: boolean) => 
  bonzoApiClient.query(BONZO_OPERATIONS.TOKEN, undefined, useCache);
