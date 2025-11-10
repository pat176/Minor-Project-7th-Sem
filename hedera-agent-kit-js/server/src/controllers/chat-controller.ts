import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../config/database.js';
import { hederaAgentService } from '../utils/agent-service.js';

export interface ChatRequest {
  message: string;
  userAddress: string;
  sessionId?: string;
  context?: Record<string, any>;
}

export interface SessionRequest {
  userAddress: string;
  metadata?: Record<string, any>;
}

export interface PreferencesRequest {
  userAddress: string;
  preferences: Record<string, any>;
}

export class ChatController {
  /**
   * Handle chat message
   */
  async chat(req: Request, res: Response): Promise<void> {
    try {
      const { message, userAddress, sessionId: providedSessionId, context = {} }: ChatRequest = req.body;

      // Get or create session
      let sessionId = providedSessionId;
      if (!sessionId) {
        sessionId = uuidv4();
        await db.createUserSession(userAddress, sessionId, { createdVia: 'chat-api' });
      } else {
        // Verify session exists
        const existingSession = await db.getUserSession(sessionId);
        if (!existingSession) {
          res.status(404).json({
            error: 'Session not found',
            message: 'The provided session ID does not exist',
          });
          return;
        }
        
        // Verify session belongs to user
        if (existingSession.userAddress !== userAddress) {
          res.status(403).json({
            error: 'Access denied',
            message: 'Session does not belong to the specified user',
          });
          return;
        }
      }

      // Get user preferences
      const preferences = await db.getUserPreferences(userAddress);

      // Process message with agent
      const agentResponse = await hederaAgentService.processMessage(message, {
        userAddress,
        sessionId,
        preferences,
        ...context,
      });

      // Save chat message to database
      const chatMessage = await db.saveChatMessage(
        sessionId,
        userAddress,
        message,
        agentResponse.response,
        agentResponse.toolsUsed,
        agentResponse.success,
        agentResponse.error
      );

      // Return response
      const responsePayload: any = {
        success: true,
        sessionId,
        messageId: chatMessage.id,
        response: agentResponse.response,
        toolsUsed: agentResponse.toolsUsed,
        timestamp: chatMessage.timestamp,
        metadata: agentResponse.metadata,
      };

      // Include transaction bytes if present (for RETURN_BYTES mode)
      if (agentResponse.bytes) {
        responsePayload.bytes = agentResponse.bytes;
      }

      res.json(responsePayload);

    } catch (error) {
      console.error('Chat error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to process chat message',
      });
    }
  }

  /**
   * Create a new session
   */
  async createSession(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress, metadata = {} }: SessionRequest = req.body;

      const sessionId = uuidv4();
      const session = await db.createUserSession(userAddress, sessionId, metadata);

      res.status(201).json({
        success: true,
        session: {
          sessionId: session.sessionId,
          userAddress: session.userAddress,
          metadata: session.metadata,
          createdAt: session.createdAt,
        },
      });

    } catch (error) {
      console.error('Create session error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to create session',
      });
    }
  }

  /**
   * Get session information
   */
  async getSession(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        res.status(400).json({ error: 'Session ID is required' });
        return;
      }

      const session = await db.getUserSession(sessionId);
      if (!session) {
        res.status(404).json({
          error: 'Session not found',
          message: 'The specified session does not exist',
        });
        return;
      }

      res.json({
        success: true,
        session: {
          sessionId: session.sessionId,
          userAddress: session.userAddress,
          metadata: session.metadata,
          createdAt: session.createdAt,
          updatedAt: session.updatedAt,
        },
      });

    } catch (error) {
      console.error('Get session error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to get session',
      });
    }
  }

  /**
   * Get chat history for a session
   */
  async getChatHistory(req: Request, res: Response): Promise<void> {
    try {
      const { sessionId } = req.params;
      if (!sessionId) {
        res.status(400).json({ error: 'Session ID is required' });
        return;
      }
      const limit = parseInt(req.query.limit as string) || 50;

      const session = await db.getUserSession(sessionId);
      if (!session) {
        res.status(404).json({
          error: 'Session not found',
          message: 'The specified session does not exist',
        });
        return;
      }

      const history = await db.getChatHistory(sessionId, limit);

      res.json({
        success: true,
        sessionId,
        history: history.map(msg => ({
          id: msg.id,
          message: msg.message,
          response: msg.response,
          toolsUsed: JSON.parse(msg.toolsUsed || '[]'),
          timestamp: msg.timestamp,
          success: msg.success,
          errorMessage: msg.errorMessage,
        })),
        total: history.length,
      });

    } catch (error) {
      console.error('Get chat history error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to get chat history',
      });
    }
  }

  /**
   * Get user's chat history across all sessions
   */
  async getUserChatHistory(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress } = req.params;
      if (!userAddress) {
        res.status(400).json({ error: 'User address is required' });
        return;
      }
      const limit = parseInt(req.query.limit as string) || 100;

      const history = await db.getUserChatHistory(userAddress, limit);
      const sessions = await db.getUserSessions(userAddress);

      res.json({
        success: true,
        userAddress,
        sessions: sessions.map(s => ({
          sessionId: s.sessionId,
          metadata: s.metadata,
          createdAt: s.createdAt,
          updatedAt: s.updatedAt,
        })),
        history: history.map(msg => ({
          id: msg.id,
          sessionId: msg.sessionId,
          message: msg.message,
          response: msg.response,
          toolsUsed: JSON.parse(msg.toolsUsed || '[]'),
          timestamp: msg.timestamp,
          success: msg.success,
          errorMessage: msg.errorMessage,
        })),
        total: history.length,
      });

    } catch (error) {
      console.error('Get user chat history error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to get user chat history',
      });
    }
  }

  /**
   * Save user preferences
   */
  async savePreferences(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress, preferences }: PreferencesRequest = req.body;

      const success = await db.saveUserPreferences(userAddress, preferences);

      if (success) {
        res.json({
          success: true,
          message: 'Preferences saved successfully',
          userAddress,
          preferences,
        });
      } else {
        res.status(500).json({
          error: 'Failed to save preferences',
          message: 'Database operation failed',
        });
      }

    } catch (error) {
      console.error('Save preferences error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to save preferences',
      });
    }
  }

  /**
   * Get user preferences
   */
  async getPreferences(req: Request, res: Response): Promise<void> {
    try {
      const { userAddress } = req.params;
      if (!userAddress) {
        res.status(400).json({ error: 'User address is required' });
        return;
      }

      const preferences = await db.getUserPreferences(userAddress);

      res.json({
        success: true,
        userAddress,
        preferences,
      });

    } catch (error) {
      console.error('Get preferences error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to get preferences',
      });
    }
  }

  /**
   * Get available tools
   */
  async getAvailableTools(req: Request, res: Response): Promise<void> {
    try {
      const tools = await hederaAgentService.getAvailableTools();

      res.json({
        success: true,
        tools,
        count: tools.length,
      });

    } catch (error) {
      console.error('Get available tools error:', error);
      res.status(500).json({
        error: 'Internal server error',
        message: error instanceof Error ? error.message : 'Failed to get available tools',
      });
    }
  }

  /**
   * Health check endpoint
   */
  async healthCheck(req: Request, res: Response): Promise<void> {
    try {
      const agentHealth = await hederaAgentService.healthCheck();
      const dbStats = await db.getStats();

      res.json({
        success: true,
        timestamp: new Date().toISOString(),
        agent: agentHealth,
        database: {
          connected: true,
          stats: dbStats,
        },
        server: {
          uptime: process.uptime(),
          memory: process.memoryUsage(),
          version: process.version,
        },
      });

    } catch (error) {
      console.error('Health check error:', error);
      res.status(500).json({
        error: 'Health check failed',
        message: error instanceof Error ? error.message : 'Unknown error',
      });
    }
  }
}

export const chatController = new ChatController();
