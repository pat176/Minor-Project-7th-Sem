# HashLens Development Guide

This guide will help you set up HashLens locally for development. HashLens is an AI-powered blockchain assistant for Hedera with plugin architecture and cross-chain intelligence.

## 📋 Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **npm** (v8 or higher)
- **Git**
- **A Hedera wallet** (HashPack, Blade Wallet, etc.)

## 🏗️ Project Structure

```
eth-delhi/
├── hedera-agent-kit-js/          # Monorepo for agent kit
│   ├── typescript/               # Core agent kit library
│   ├── server/                   # Express.js API server
│   └── package.json             # Root package.json with workspaces
└── frontend/                     # Next.js frontend application
```

## 🚀 Quick Start

### 1. Clone the Repository

```bash
git clone <repository-url>
cd eth-delhi
```

### 2. Set Up Environment Variables

#### Backend Environment (.env)
Create `.env` file in `hedera-agent-kit-js/server/`:

```bash
cd hedera-agent-kit-js/server
cp env.example .env
```

Edit the `.env` file and add your API keys:

```env
# Required: Google AI API Key for Gemini
GOOGLE_API_KEY=your_google_api_key_here

# Optional: MCP Configuration
MCP_SUBGRAPH_URL=https://subgraphs.mcp.thegraph.com/sse
MCP_TOKEN_API_URL=https://token-api.mcp.example.com/sse
AUTH_HEADER=your_auth_header_if_needed

# Server Configuration
PORT=3001
NODE_ENV=development

# Database (SQLite - auto-created)
DATABASE_PATH=./data/agent.db
```

#### Frontend Environment (.env.local)
Create `.env.local` file in `frontend/`:

```bash
cd ../../../frontend
cp env.example .env.local
```

Edit the `.env.local` file:

```env
# Hedera Wallet Connect Project ID
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id

# API Configuration
NEXT_PUBLIC_API_BASE_URL=http://localhost:3001
```

### 3. Install Dependencies and Build

```bash
# Build TypeScript library first
cd hedera-agent-kit-js/typescript
npm install
npm run build

# Install server dependencies
cd ../server
npm install

# Install frontend dependencies
cd ../../frontend
npm install
```

## 🔧 Development Workflow

### Starting the Backend Server

```bash
cd hedera-agent-kit-js/server
npm run dev
```

The server will start on `http://localhost:3001` with:
- Health endpoint: `http://localhost:3001/health`
- Chat API: `http://localhost:3001/api/v1/chat`
- Auto-reload on file changes

### Starting the Frontend

```bash
cd frontend
npm run dev
```

### Full Development Setup

For the complete development experience, run both:

```bash
# Terminal 1: Backend
cd hedera-agent-kit-js/server && npm run dev

# Terminal 2: Frontend  
cd frontend && npm run dev
```
## 🛠️ Available Scripts

### Backend (hedera-agent-kit-js/server)

```bash
npm run dev          # Start development server with hot reload
npm run build        # Build TypeScript to JavaScript
npm start            # Start production server
npm run db:migrate   # Run database migrations
```

### Frontend

```bash
npm run dev          # Start Next.js development server
npm run build        # Build for production
npm start            # Start production server
npm run lint         # Run ESLint
```

## 🧪 Testing the Setup

### 1. Verify Backend is Running

```bash
curl http://localhost:3001/health
```

Expected response:
```json
{
  "success": true,
  "status": "healthy",
  "timestamp": "2024-01-01T00:00:00.000Z",
  "agent": {
    "status": "healthy",
    "toolsLoaded": 20
  }
}
```

### 2. Test Frontend Connection

1. Open `http://localhost:3000`
2. You should see the HashLens chat interface
3. Try connecting a Hedera wallet
4. Send a test message like "What's my HBAR balance?"

## 📁 Key Files to Know

### Configuration Files
- `hedera-agent-kit-js/package.json` - Root workspace configuration
- `hedera-agent-kit-js/server/package.json` - Server dependencies
- `hedera-agent-kit-js/typescript/package.json` - Library configuration
- `frontend/package.json` - Frontend dependencies

### Environment Files
- `hedera-agent-kit-js/server/.env` - Backend configuration
- `frontend/.env.local` - Frontend configuration

### Main Source Files
- `hedera-agent-kit-js/server/src/server.ts` - Express server entry point
- `hedera-agent-kit-js/server/src/utils/agent-service.ts` - AI agent logic
- `frontend/app/page.tsx` - Main frontend page
- `frontend/components/chat-interface.tsx` - Chat component

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly using this development guide
5. Submit a pull request

## 📞 Support

If you encounter issues not covered in this guide:

1. Check the terminal output for specific error messages
2. Verify all environment variables are set correctly
3. Ensure all dependencies are installed and built
4. Check that required services (Hedera network, Google AI) are accessible

---

Happy coding! 🎉

