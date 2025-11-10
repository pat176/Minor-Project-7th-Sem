# Hedera Agent Kit Frontend

A modern, responsive frontend for the Hedera Agent Kit - an AI-powered blockchain assistant for Hedera with DeFi integration.

## Features

- 🎨 **Modern Matte Black Design** - Clean, professional interface with minimal gradients
- 🔗 **Hedera Wallet Integration** - Connect with HashPack, Blade, Kabila, and other WalletConnect compatible wallets
- 💬 **AI Chat Interface** - Natural language interaction with the Hedera Agent
- 🔐 **Transaction Signing** - Automatic transaction signing with connected wallets
- 📱 **Responsive Design** - Works perfectly on desktop and mobile devices
- ⚡ **Real-time Updates** - Live server status and chat functionality

## Tech Stack

- **Next.js 15** - React framework with App Router
- **TypeScript** - Type-safe development
- **Tailwind CSS 4** - Modern styling with custom design system
- **Hedera Wallet Connect** - Wallet integration for Hedera
- **Lucide React** - Beautiful icons
- **Geist Font** - Modern typography

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup

Copy the example environment file and configure it:

```bash
cp env.example .env.local
```

Edit `.env.local` with your configuration:

```env
# API Configuration
NEXT_PUBLIC_API_URL=http://localhost:3000

# WalletConnect Configuration
# Get your project ID from https://cloud.walletconnect.com/
NEXT_PUBLIC_WALLETCONNECT_PROJECT_ID=your_walletconnect_project_id_here
```

### 3. Start Development Server

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000) to see the application.

### 4. Build for Production

```bash
npm run build
npm start
```

## Configuration

### WalletConnect Setup

1. Go to [WalletConnect Cloud](https://cloud.walletconnect.com/)
2. Create a new project
3. Copy your Project ID
4. Add it to your `.env.local` file

### API Configuration

Make sure your Hedera Agent Kit server is running on the configured API URL (default: `http://localhost:3000`).

## Project Structure

```
frontend/
├── app/                    # Next.js App Router
│   ├── globals.css        # Global styles with matte black theme
│   ├── layout.tsx         # Root layout component
│   └── page.tsx           # Main page component
├── components/            # React components
│   ├── ui/               # Reusable UI components
│   │   ├── button.tsx
│   │   ├── card.tsx
│   │   └── input.tsx
│   ├── chat-interface.tsx # Main chat interface
│   └── wallet-connect.tsx # Wallet connection component
├── lib/                  # Utility libraries
│   ├── api.ts           # API client for server communication
│   └── wallet.ts        # Wallet service for Hedera integration
└── public/              # Static assets
```

## Features Overview

### Wallet Connection
- **Multi-wallet Support**: HashPack, Blade, Kabila, and other WalletConnect compatible wallets
- **Auto-detection**: Automatically detects and connects to available wallets
- **Session Management**: Persistent wallet sessions across page reloads

### Chat Interface
- **Natural Language**: Interact with the AI agent using plain English
- **Transaction Handling**: Automatic transaction signing and execution
- **Tool Tracking**: Shows which blockchain tools were used for each request
- **Error Handling**: Comprehensive error messages and recovery suggestions

### Transaction Management
- **RETURN_BYTES Mode**: Displays transaction bytes for manual signing
- **Auto-execution**: Automatically signs and executes transactions when wallet is connected
- **Status Tracking**: Real-time transaction status updates
- **Receipt Display**: Shows transaction IDs and confirmation details

## Available AI Tools

The frontend automatically discovers and displays available tools from the server, including:

- **Core Hedera Operations**: Token creation, transfers, account management
- **DeFi Integration**: Bonzo Finance lending and borrowing
- **Query Tools**: Account balances, transaction history, protocol stats
- **EVM Support**: Smart contract interactions

## Styling

The application uses a custom matte black design system with:

- **Primary Colors**: Deep blacks (#0a0a0a) and whites (#ffffff)
- **Accent Colors**: Subtle grays for borders and secondary elements
- **Typography**: Geist font family for modern readability
- **Components**: Consistent styling across all UI elements
- **Responsive**: Mobile-first design approach

## API Integration

The frontend communicates with the Hedera Agent Kit server through a comprehensive API client that handles:

- **Chat Messages**: Sending user queries and receiving AI responses
- **Session Management**: Creating and managing user sessions
- **Tool Discovery**: Fetching available blockchain tools
- **Health Monitoring**: Server status and connectivity checks
- **User Preferences**: Saving and retrieving user settings

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For support and questions:
- Check the [Hedera Agent Kit documentation](../README.md)
- Open an issue on GitHub
- Join the Hedera developer community