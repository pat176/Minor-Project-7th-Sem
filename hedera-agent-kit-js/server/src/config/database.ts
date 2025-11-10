import sqlite3 from 'sqlite3';
import path from 'path';
import fs from 'fs';
import { promisify } from 'util';

export interface UserSession {
  id: string;
  userAddress: string;
  sessionId: string;
  metadata?: Record<string, any>;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  userAddress: string;
  message: string;
  response: string;
  toolsUsed?: string; // JSON string of tools used
  timestamp: string;
  success: boolean;
  errorMessage?: string;
}

export interface UserPreferences {
  userAddress: string;
  preferences: string; // JSON string of user preferences
  createdAt: string;
  updatedAt: string;
}

class DatabaseManager {
  private db: sqlite3.Database;
  private dbPath: string;
  private runAsync: (sql: string, params?: any[]) => Promise<sqlite3.RunResult>;
  private getAsync: (sql: string, params?: any[]) => Promise<any>;
  private allAsync: (sql: string, params?: any[]) => Promise<any[]>;

  constructor(dbPath: string = './data/agent.db') {
    this.dbPath = path.resolve(dbPath);
    
    // Ensure data directory exists
    const dataDir = path.dirname(this.dbPath);
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }

    // Enable verbose mode in development
    const sqlite3Verbose = process.env.NODE_ENV === 'development' ? sqlite3.verbose() : sqlite3;
    this.db = new sqlite3Verbose.Database(this.dbPath);

    // Promisify database methods
    this.runAsync = promisify(this.db.run.bind(this.db));
    this.getAsync = promisify(this.db.get.bind(this.db));
    this.allAsync = promisify(this.db.all.bind(this.db));
    
    this.initializeTables();
  }

  private async initializeTables(): Promise<void> {
    try {
      // Enable WAL mode and other optimizations
      await this.runAsync('PRAGMA journal_mode = WAL');
      await this.runAsync('PRAGMA synchronous = NORMAL');
      await this.runAsync('PRAGMA cache_size = 1000');
      await this.runAsync('PRAGMA temp_store = memory');

      // User Sessions table
      await this.runAsync(`
        CREATE TABLE IF NOT EXISTS user_sessions (
          id TEXT PRIMARY KEY,
          user_address TEXT NOT NULL,
          session_id TEXT NOT NULL UNIQUE,
          metadata TEXT DEFAULT '{}',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Chat Messages table
      await this.runAsync(`
        CREATE TABLE IF NOT EXISTS chat_messages (
          id TEXT PRIMARY KEY,
          session_id TEXT NOT NULL,
          user_address TEXT NOT NULL,
          message TEXT NOT NULL,
          response TEXT NOT NULL,
          tools_used TEXT DEFAULT '[]',
          timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
          success BOOLEAN DEFAULT 1,
          error_message TEXT,
          FOREIGN KEY (session_id) REFERENCES user_sessions (session_id)
        )
      `);

      // User Preferences table
      await this.runAsync(`
        CREATE TABLE IF NOT EXISTS user_preferences (
          user_address TEXT PRIMARY KEY,
          preferences TEXT DEFAULT '{}',
          created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
          updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
      `);

      // Create indexes for better performance
      await this.runAsync('CREATE INDEX IF NOT EXISTS idx_user_sessions_address ON user_sessions (user_address)');
      await this.runAsync('CREATE INDEX IF NOT EXISTS idx_chat_messages_session ON chat_messages (session_id)');
      await this.runAsync('CREATE INDEX IF NOT EXISTS idx_chat_messages_address ON chat_messages (user_address)');
      await this.runAsync('CREATE INDEX IF NOT EXISTS idx_chat_messages_timestamp ON chat_messages (timestamp)');

      console.log('✅ Database initialized successfully');
    } catch (error) {
      console.error('❌ Database initialization failed:', error);
      throw error;
    }
  }

  // User Sessions methods
  async createUserSession(userAddress: string, sessionId: string, metadata: Record<string, any> = {}): Promise<UserSession> {
    const id = crypto.randomUUID();
    
    await this.runAsync(`
      INSERT INTO user_sessions (id, user_address, session_id, metadata)
      VALUES (?, ?, ?, ?)
    `, [id, userAddress, sessionId, JSON.stringify(metadata)]);
    
    return await this.getUserSession(sessionId) as UserSession;
  }

  async getUserSession(sessionId: string): Promise<UserSession | null> {
    const row = await this.getAsync('SELECT * FROM user_sessions WHERE session_id = ?', [sessionId]);
    
    if (!row) return null;
    
    return {
      id: row.id,
      userAddress: row.user_address,
      sessionId: row.session_id,
      metadata: JSON.parse(row.metadata || '{}'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    };
  }

  async getUserSessions(userAddress: string): Promise<UserSession[]> {
    const rows = await this.allAsync('SELECT * FROM user_sessions WHERE user_address = ? ORDER BY updated_at DESC', [userAddress]);
    
    return rows.map(row => ({
      id: row.id,
      userAddress: row.user_address,
      sessionId: row.session_id,
      metadata: JSON.parse(row.metadata || '{}'),
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  }

  async updateUserSession(sessionId: string, metadata: Record<string, any>): Promise<boolean> {
    const result = await this.runAsync(`
      UPDATE user_sessions 
      SET metadata = ?, updated_at = CURRENT_TIMESTAMP 
      WHERE session_id = ?
    `, [JSON.stringify(metadata), sessionId]);
    
    return result.changes !== undefined && result.changes > 0;
  }

  // Chat Messages methods
  async saveChatMessage(
    sessionId: string,
    userAddress: string,
    message: string,
    response: string,
    toolsUsed: string[] = [],
    success: boolean = true,
    errorMessage?: string
  ): Promise<ChatMessage> {
    const id = crypto.randomUUID();
    
    await this.runAsync(`
      INSERT INTO chat_messages (id, session_id, user_address, message, response, tools_used, success, error_message)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [id, sessionId, userAddress, message, response, JSON.stringify(toolsUsed), success, errorMessage]);
    
    return await this.getChatMessage(id) as ChatMessage;
  }

  async getChatMessage(id: string): Promise<ChatMessage | null> {
    const row = await this.getAsync('SELECT * FROM chat_messages WHERE id = ?', [id]);
    
    if (!row) return null;
    
    return {
      id: row.id,
      sessionId: row.session_id,
      userAddress: row.user_address,
      message: row.message,
      response: row.response,
      toolsUsed: row.tools_used,
      timestamp: row.timestamp,
      success: Boolean(row.success),
      errorMessage: row.error_message,
    };
  }

  async getChatHistory(sessionId: string, limit: number = 50): Promise<ChatMessage[]> {
    const rows = await this.allAsync(`
      SELECT * FROM chat_messages 
      WHERE session_id = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `, [sessionId, limit]);
    
    return rows.map(row => ({
      id: row.id,
      sessionId: row.session_id,
      userAddress: row.user_address,
      message: row.message,
      response: row.response,
      toolsUsed: row.tools_used,
      timestamp: row.timestamp,
      success: Boolean(row.success),
      errorMessage: row.error_message,
    }));
  }

  async getUserChatHistory(userAddress: string, limit: number = 100): Promise<ChatMessage[]> {
    const rows = await this.allAsync(`
      SELECT * FROM chat_messages 
      WHERE user_address = ? 
      ORDER BY timestamp DESC 
      LIMIT ?
    `, [userAddress, limit]);
    
    return rows.map(row => ({
      id: row.id,
      sessionId: row.session_id,
      userAddress: row.user_address,
      message: row.message,
      response: row.response,
      toolsUsed: row.tools_used,
      timestamp: row.timestamp,
      success: Boolean(row.success),
      errorMessage: row.error_message,
    }));
  }

  // User Preferences methods
  async getUserPreferences(userAddress: string): Promise<Record<string, any>> {
    const row = await this.getAsync('SELECT preferences FROM user_preferences WHERE user_address = ?', [userAddress]);
    
    if (!row) return {};
    
    return JSON.parse(row.preferences || '{}');
  }

  async saveUserPreferences(userAddress: string, preferences: Record<string, any>): Promise<boolean> {
    const result = await this.runAsync(`
      INSERT OR REPLACE INTO user_preferences (user_address, preferences, updated_at)
      VALUES (?, ?, CURRENT_TIMESTAMP)
    `, [userAddress, JSON.stringify(preferences)]);
    
    return result.changes !== undefined && result.changes > 0;
  }

  // Utility methods
  async getStats(): Promise<Record<string, number>> {
    const totalSessions = await this.getAsync('SELECT COUNT(*) as count FROM user_sessions');
    const totalMessages = await this.getAsync('SELECT COUNT(*) as count FROM chat_messages');
    const uniqueUsers = await this.getAsync('SELECT COUNT(DISTINCT user_address) as count FROM user_sessions');
    const successfulMessages = await this.getAsync('SELECT COUNT(*) as count FROM chat_messages WHERE success = 1');
    
    return {
      totalSessions: totalSessions.count,
      totalMessages: totalMessages.count,
      uniqueUsers: uniqueUsers.count,
      successfulMessages: successfulMessages.count,
      successRate: totalMessages.count > 0 ? (successfulMessages.count / totalMessages.count) * 100 : 0,
    };
  }

  close(): void {
    this.db.close();
  }
}

// Export singleton instance
export const db = new DatabaseManager(process.env.DATABASE_PATH || './data/agent.db');

export default DatabaseManager;
