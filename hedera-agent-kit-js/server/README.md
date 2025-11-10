# Hedera Agent Kit Server

Express.js server for the Hedera Agent Kit with chat endpoints, SQLite database, and comprehensive API for blockchain interactions on Hedera.

## Features

- 🚀 **Express.js Server** - RESTful API with TypeScript
- 💬 **Chat Endpoints** - Interact with Hedera Agent via HTTP
- 🗄️ **SQLite Database** - Store user sessions, chat history, and preferences
- 🔐 **Security** - Helmet, CORS, rate limiting, input validation
- 📊 **Monitoring** - Health checks, logging, performance metrics
- 🛠️ **Hedera Integration** - Full access to Hedera Agent Kit tools
- 🤖 **AI Agent** - Google Gemini-powered blockchain assistant

## Quick Start

### 1. Install Dependencies

```bash
cd server
npm install
```

### 2. Environment Setup

Copy the environment template:

```bash
cp env.example .env
```

Edit `.env` with your configuration:

```env
# Server Configuration
PORT=3000
NODE_ENV=development

# Database
DATABASE_PATH=./data/agent.db

# Hedera Configuration
HEDERA_NETWORK=mainnet
HEDERA_ACCOUNT_ID=your_account_id
HEDERA_PRIVATE_KEY=your_private_key

# Google API Key for Gemini LLM
GOOGLE_API_KEY=your_google_api_key_here

# The Graph Gateway API Key
GATEWAY_API_KEY=your_gateway_api_key_here

# The Graph Market JWT Access Token
ACCESS_TOKEN=your_thegraph_market_jwt_token_here
```

### 3. Initialize Database

```bash
npm run db:migrate
```

### 4. Start Development Server

```bash
npm run dev
```

### 5. Start Production Server

```bash
npm run build
npm start
```

## API Endpoints

### Chat API

#### Send Message
```http
POST /api/v1/chat
Content-Type: application/json

{
  "message": "What's my HBAR balance?",
  "userAddress": "0.0.123456",
  "sessionId": "optional-session-id",
  "context": {}
}
```

#### Create Session
```http
POST /api/v1/chat/sessions
Content-Type: application/json

{
  "userAddress": "0.0.123456",
  "metadata": {
    "clientVersion": "1.0.0",
    "platform": "web"
  }
}
```

#### Get Chat History
```http
GET /api/v1/chat/sessions/{sessionId}/history?limit=50
GET /api/v1/chat/users/{userAddress}/history?limit=100
```

#### User Preferences
```http
POST /api/v1/chat/users/preferences
Content-Type: application/json

{
  "userAddress": "0.0.123456",
  "preferences": {
    "defaultNetwork": "mainnet",
    "notifications": true
  }
}

GET /api/v1/chat/users/{userAddress}/preferences
```

#### Available Tools
```http
GET /api/v1/chat/tools
```

#### Health Check
```http
GET /api/v1/chat/health
GET /health
```

## Database Schema

### User Sessions
```sql
CREATE TABLE user_sessions (
  id TEXT PRIMARY KEY,
  user_address TEXT NOT NULL,
  session_id TEXT NOT NULL UNIQUE,
  metadata TEXT DEFAULT '{}',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

### Chat Messages
```sql
CREATE TABLE chat_messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL,
  user_address TEXT NOT NULL,
  message TEXT NOT NULL,
  response TEXT NOT NULL,
  tools_used TEXT DEFAULT '[]',
  timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
  success BOOLEAN DEFAULT 1,
  error_message TEXT
);
```

### User Preferences
```sql
CREATE TABLE user_preferences (
  user_address TEXT PRIMARY KEY,
  preferences TEXT DEFAULT '{}',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Available Agent Tools

The server provides access to all Hedera Agent Kit tools:

### Core Tools
- **Token Operations**: Create, mint, transfer fungible tokens
- **Account Management**: Create accounts, check balances, transfer HBAR
- **Consensus Service**: Create topics, submit messages
- **Smart Contracts**: Deploy and call EVM contracts
- **Queries**: Get account info, token info, transaction details

### DeFi Tools (Bonzo Finance)
- **Market Data**: Get lending rates, protocol stats
- **Portfolio**: Check account dashboard, positions
- **Transactions**: Deposit, withdraw, approve tokens

## Security Features

- **Helmet.js** - Security headers
- **CORS** - Cross-origin resource sharing
- **Rate Limiting** - Prevent abuse
- **Input Validation** - Zod schema validation
- **Error Handling** - Comprehensive error management
- **Request Logging** - Morgan + custom logging

## Development

### Project Structure
```
server/
├── src/
│   ├── config/          # Database and configuration
│   ├── controllers/     # Request handlers
│   ├── middleware/      # Express middleware
│   ├── models/          # Data models and types
│   ├── routes/          # API routes
│   ├── utils/           # Utilities and services
│   └── server.ts        # Main server file
├── data/                # SQLite database files
├── logs/                # Log files
├── package.json
└── tsconfig.json
```

### Scripts
- `npm run dev` - Start development server with hot reload
- `npm run build` - Build TypeScript to JavaScript
- `npm start` - Start production server
- `npm run db:migrate` - Run database migrations

### Environment Variables
- `PORT` - Server port (default: 3000)
- `NODE_ENV` - Environment (development/production)
- `DATABASE_PATH` - SQLite database path
- `CORS_ORIGIN` - Allowed CORS origins
- `RATE_LIMIT_*` - Rate limiting configuration
- `LOG_LEVEL` - Logging level

## Monitoring & Health

### Health Check Response
```json
{
  "success": true,
  "timestamp": "2024-01-01T00:00:00.000Z",
  "agent": {
    "status": "healthy",
    "details": {
      "initialized": true,
      "agentReady": true,
      "hederaClient": true,
      "llmConfigured": true
    }
  },
  "database": {
    "connected": true,
    "stats": {
      "totalSessions": 42,
      "totalMessages": 156,
      "uniqueUsers": 23,
      "successfulMessages": 148,
      "successRate": 94.87
    }
  },
  "server": {
    "uptime": 3600,
    "memory": {...},
    "version": "v18.17.0"
  }
}
```

## Error Handling

All endpoints return consistent error responses:

```json
{
  "error": "Error Type",
  "message": "Human-readable error message",
  "details": [...],
  "timestamp": "2024-01-01T00:00:00.000Z"
}
```

Common HTTP status codes:
- `400` - Bad Request (validation errors)
- `401` - Unauthorized
- `403` - Forbidden
- `404` - Not Found
- `429` - Too Many Requests (rate limiting)
- `500` - Internal Server Error

## Production Deployment

### Docker (Recommended)
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
EXPOSE 3000
CMD ["npm", "start"]
```

### Environment Variables for Production
```env
NODE_ENV=production
PORT=3000
DATABASE_PATH=/data/agent.db
LOG_LEVEL=warn
RATE_LIMIT_MAX_REQUESTS=100
```

### Process Management
Use PM2 or similar process manager:

```bash
npm install -g pm2
pm2 start dist/server.js --name hedera-agent-server
```

## License

MIT License - see the main project LICENSE file.
