import { Router } from 'express';
import { chatController } from '../controllers/chat-controller.js';
import { 
  validateRequest, 
  chatRequestSchema, 
  sessionRequestSchema, 
  preferencesRequestSchema 
} from '../middleware/validation.js';

const router = Router();

/**
 * @route POST /api/v1/chat
 * @desc Send a message to the Hedera agent
 * @body { message: string, userAddress: string, sessionId?: string, context?: object }
 */
router.post('/', validateRequest(chatRequestSchema), chatController.chat.bind(chatController));

/**
 * @route POST /api/v1/chat/sessions
 * @desc Create a new chat session
 * @body { userAddress: string, metadata?: object }
 */
router.post('/sessions', validateRequest(sessionRequestSchema), chatController.createSession.bind(chatController));

/**
 * @route GET /api/v1/chat/sessions/:sessionId
 * @desc Get session information
 */
router.get('/sessions/:sessionId', chatController.getSession.bind(chatController));

/**
 * @route GET /api/v1/chat/sessions/:sessionId/history
 * @desc Get chat history for a session
 * @query limit?: number (default: 50)
 */
router.get('/sessions/:sessionId/history', chatController.getChatHistory.bind(chatController));

/**
 * @route GET /api/v1/chat/users/:userAddress/history
 * @desc Get user's chat history across all sessions
 * @query limit?: number (default: 100)
 */
router.get('/users/:userAddress/history', chatController.getUserChatHistory.bind(chatController));

/**
 * @route POST /api/v1/chat/users/preferences
 * @desc Save user preferences
 * @body { userAddress: string, preferences: object }
 */
router.post('/users/preferences', validateRequest(preferencesRequestSchema), chatController.savePreferences.bind(chatController));

/**
 * @route GET /api/v1/chat/users/:userAddress/preferences
 * @desc Get user preferences
 */
router.get('/users/:userAddress/preferences', chatController.getPreferences.bind(chatController));

/**
 * @route GET /api/v1/chat/tools
 * @desc Get available agent tools
 */
router.get('/tools', chatController.getAvailableTools.bind(chatController));

/**
 * @route GET /api/v1/chat/health
 * @desc Health check endpoint
 */
router.get('/health', chatController.healthCheck.bind(chatController));

export default router;


