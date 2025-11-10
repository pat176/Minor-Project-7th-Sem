import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

// Import middleware
import { 
  createRateLimiter, 
  errorHandler, 
  requestLogger 
} from './middleware/validation.js';

// Import routes
import chatRoutes from './routes/chat-routes.js';

// Import services
import { hederaAgentService } from './utils/agent-service.js';
import { db } from './config/database.js';

// Load environment variables
dotenv.config();

// Get directory name for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

class HederaAgentServer {
  private app: express.Application;
  private port: number;

  constructor() {
    this.app = express();
    this.port = parseInt(process.env.PORT || '3000');
    
    this.setupMiddleware();
    this.setupRoutes();
    this.setupErrorHandling();
  }

  private setupMiddleware(): void {
    // Security middleware
    this.app.use(helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
        },
      },
      crossOriginEmbedderPolicy: false,
    }));

    // CORS configuration
    const corsOptions = {
      origin: process.env.CORS_ORIGIN?.split(',') || ['http://localhost:3000'],
      credentials: true,
      optionsSuccessStatus: 200,
    };
    this.app.use(cors(corsOptions));

    // Compression
    this.app.use(compression());

    // Request logging
    if (process.env.NODE_ENV === 'development') {
      this.app.use(morgan('dev'));
    } else {
      this.app.use(morgan('combined'));
    }
    this.app.use(requestLogger);

    // Body parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Rate limiting
    this.app.use(createRateLimiter());

    // Trust proxy (for rate limiting and IP detection)
    this.app.set('trust proxy', 1);
  }

  private setupRoutes(): void {
    // API version prefix
    const apiVersion = process.env.API_VERSION || 'v1';

    // Health check endpoint (no rate limiting)
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: process.env.npm_package_version || '1.0.0',
      });
    });

    // API routes
    this.app.use(`/api/${apiVersion}/chat`, chatRoutes);

    // Root endpoint
    this.app.get('/', (req, res) => {
      res.json({
        message: 'Hedera Agent Kit Server',
        version: process.env.npm_package_version || '1.0.0',
        timestamp: new Date().toISOString(),
        endpoints: {
          health: '/health',
          chat: `/api/${apiVersion}/chat`,
          docs: '/docs', // Future: API documentation
        },
      });
    });

    // 404 handler - must be last
    this.app.use((req, res) => {
      res.status(404).json({
        error: 'Not Found',
        message: `Route ${req.method} ${req.originalUrl} not found`,
        timestamp: new Date().toISOString(),
      });
    });
  }

  private setupErrorHandling(): void {
    // Global error handler
    this.app.use(errorHandler);

    // Graceful shutdown handlers
    process.on('SIGTERM', this.gracefulShutdown.bind(this));
    process.on('SIGINT', this.gracefulShutdown.bind(this));

    // Unhandled promise rejection handler
    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      // Don't exit the process in production, just log
      if (process.env.NODE_ENV === 'development') {
        process.exit(1);
      }
    });

    // Uncaught exception handler
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      // Exit the process for uncaught exceptions
      process.exit(1);
    });
  }

  public async start(): Promise<void> {
    try {
      console.log('🚀 Starting Hedera Agent Server...');

      // Initialize agent service
      console.log('🤖 Initializing Hedera Agent Service...');
      await hederaAgentService.initialize();

      // Start server
      this.app.listen(this.port, async () => {
        const dbStats = await db.getStats();
        console.log(`
╭─────────────────────────────────────────────────╮
│                                                 │
│  🌟 Hedera Agent Kit Server Started!           │
│                                                 │
│  Port: ${this.port.toString().padEnd(41)} │
│  Environment: ${(process.env.NODE_ENV || 'development').padEnd(33)} │
│  API Version: ${(process.env.API_VERSION || 'v1').padEnd(33)} │
│                                                 │
│  Endpoints:                                     │
│  • Health: http://localhost:${this.port}/health${' '.repeat(11)} │
│  • Chat API: http://localhost:${this.port}/api/v1/chat${' '.repeat(7)} │
│                                                 │
│  Database: SQLite (${dbStats.totalSessions ?? 0} sessions, ${dbStats.totalMessages ?? 0} messages)${' '.repeat(Math.max(0, 10 - (dbStats.totalSessions ?? 0).toString().length - (dbStats.totalMessages ?? 0).toString().length))} │
│  Agent: ${hederaAgentService.isReady() ? '✅ Ready' : '❌ Not Ready'}${' '.repeat(32)} │
│                                                 │
╰─────────────────────────────────────────────────╯
        `);

        console.log('📡 Server is ready to accept connections!');
      });

    } catch (error) {
      console.error('❌ Failed to start server:', error);
      process.exit(1);
    }
  }

  private async gracefulShutdown(signal: string): Promise<void> {
    console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);

    try {
      // Close database connection
      console.log('📦 Closing database connection...');
      db.close();

      console.log('✅ Graceful shutdown completed');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error during graceful shutdown:', error);
      process.exit(1);
    }
  }
}

// Start server if this file is run directly
if (import.meta.url === `file://${process.argv[1]}`) {
  const server = new HederaAgentServer();
  server.start().catch((error) => {
    console.error('Failed to start server:', error);
    process.exit(1);
  });
}

export default HederaAgentServer;

