# DeFi Plugins for Hedera Agent Kit

This document describes the DeFi plugins added to the Hedera Agent Kit, providing integration with popular DeFi protocols on the Hedera network.

## Overview

The DeFi plugins enable AI agents to interact with decentralized finance protocols on Hedera, including:

- **SaucerSwap**: The leading DEX (Decentralized Exchange) on Hedera
- **Bonzo Finance**: A lending and borrowing protocol

## SaucerSwap Plugin

SaucerSwap is the dominant DEX on Hedera with over 44% of total DeFi TVL and 60% of unique active wallets.

### Available Tools

#### 1. Get SaucerSwap Statistics (`getSaucerSwapStats`)
Retrieves general statistics from SaucerSwap DEX including TVL, trading volume, and protocol metrics.

**Parameters:**
- `includeTokenStats` (optional): Include detailed token statistics
- `includePairStats` (optional): Include trading pair statistics

**Example Usage:**
```typescript
// Get basic stats
await agent.invoke({ input: "Show me SaucerSwap statistics" });

// Get comprehensive stats with token and pair data
await agent.invoke({ input: "Get SaucerSwap stats including token and pair statistics" });
```

#### 2. Get SaucerSwap Pools (`getSaucerSwapPools`)
Fetches liquidity pool information from SaucerSwap DEX.

**Parameters:**
- `poolAddress` (optional): Specific pool address to query
- `tokenA` (optional): Filter by token A (e.g., HBAR, SAUCE, USDC)
- `tokenB` (optional): Filter by token B
- `minLiquidity` (optional): Minimum liquidity threshold
- `sortBy` (optional): Sort by liquidity, volume24h, or apy
- `limit` (optional): Maximum number of pools to return (1-100)

**Example Usage:**
```typescript
// Get top liquidity pools
await agent.invoke({ input: "Show me the top 10 liquidity pools on SaucerSwap" });

// Find HBAR/USDC pools
await agent.invoke({ input: "Find HBAR/USDC pools on SaucerSwap with minimum $10000 liquidity" });
```

#### 3. Get SaucerSwap Tokens (`getSaucerSwapTokens`)
Retrieves token information and pricing data from SaucerSwap DEX.

**Parameters:**
- `tokenSymbol` (optional): Specific token symbol (e.g., HBAR, SAUCE, USDC)
- `tokenAddress` (optional): Specific token contract address
- `includePrice` (optional): Include current price information
- `includeLiquidity` (optional): Include liquidity information
- `includeVolume` (optional): Include 24h trading volume
- `sortBy` (optional): Sort by volume, liquidity, price, or symbol
- `limit` (optional): Maximum number of tokens (1-100)

**Example Usage:**
```typescript
// Get token information for SAUCE
await agent.invoke({ input: "Get information about SAUCE token on SaucerSwap" });

// Get top tokens by volume
await agent.invoke({ input: "Show me the top 20 tokens by trading volume on SaucerSwap" });
```

#### 4. Get SaucerSwap Quote (`getSaucerSwapQuote`)
Gets swap quotes and price information for token pairs on SaucerSwap.

**Parameters:**
- `tokenIn`: Input token symbol or address (e.g., HBAR, SAUCE, USDC)
- `tokenOut`: Output token symbol or address
- `amountIn`: Amount of input token to swap
- `slippage` (optional): Maximum slippage tolerance (0-50%, default: 0.5%)
- `includeRoute` (optional): Include swap route information
- `includePriceImpact` (optional): Include price impact calculation

**Example Usage:**
```typescript
// Get quote for swapping 100 HBAR to USDC
await agent.invoke({ input: "Get a quote for swapping 100 HBAR to USDC on SaucerSwap" });

// Get quote with custom slippage
await agent.invoke({ input: "Quote 1000 SAUCE to HBAR with 1% slippage on SaucerSwap" });
```

## Bonzo Finance Plugin

Bonzo Finance is a lending and borrowing protocol on Hedera, similar to Aave, with steady TVL growth.

### Available Tools

#### 1. Get Bonzo Market Information (`getBonzoMarketInfo`)
Fetches market data and lending information from Bonzo Finance.

**Parameters:**
- `asset` (optional): Specific asset (HBAR, SAUCE, USDC, xSAUCE)
- `includeRates` (optional): Include lending and borrowing rates
- `includeLiquidity` (optional): Include liquidity information
- `includeUtilization` (optional): Include utilization rates

**Example Usage:**
```typescript
// Get all market information
await agent.invoke({ input: "Show me all Bonzo Finance markets" });

// Get HBAR market info
await agent.invoke({ input: "Get Bonzo Finance market information for HBAR" });
```

#### 2. Get Bonzo Account Dashboard (`getBonzoAccountDashboard`)
Fetches account-specific data including positions, earnings, and portfolio metrics.

**Parameters:**
- `accountId` (optional): Hedera account ID (uses context account if not provided)
- `includePositions` (optional): Include lending and borrowing positions
- `includeEarnings` (optional): Include earnings and interest accrued
- `includeHealthFactor` (optional): Include health factor and liquidation risk
- `includeHistory` (optional): Include transaction history

**Example Usage:**
```typescript
// Get dashboard for current account
await agent.invoke({ input: "Show my Bonzo Finance dashboard" });

// Get dashboard for specific account
await agent.invoke({ input: "Get Bonzo dashboard for account 0.0.123456" });
```

#### 3. Get Bonzo Protocol Statistics (`getBonzoProtocolStats`)
Fetches protocol-level statistics and metrics from Bonzo Finance.

**Parameters:**
- `includeTokenInfo` (optional): Include BONZO token information
- `includeTVL` (optional): Include TVL breakdown
- `includeUserMetrics` (optional): Include user count and activity metrics
- `includeHistorical` (optional): Include historical data trends

**Example Usage:**
```typescript
// Get protocol statistics
await agent.invoke({ input: "Show me Bonzo Finance protocol statistics" });

// Get comprehensive stats with token and user metrics
await agent.invoke({ input: "Get Bonzo protocol stats including BONZO token info and user metrics" });
```

#### 4. Get Bonzo Lending Rates (`getBonzoLendingRates`)
Fetches current lending and borrowing rates for all supported assets.

**Parameters:**
- `asset` (optional): Specific asset to query
- `compareRates` (optional): Include rate comparisons across assets
- `includeHistorical` (optional): Include historical rate trends
- `includeAPY` (optional): Include APY calculations
- `sortBy` (optional): Sort by supplyRate, borrowRate, utilization, or liquidity

**Example Usage:**
```typescript
// Get all lending rates
await agent.invoke({ input: "Show me current lending rates on Bonzo Finance" });

// Compare rates across assets
await agent.invoke({ input: "Compare lending rates across all assets on Bonzo with rate rankings" });
```

## Configuration

### Environment Variables

The plugins use the following environment variables:

```bash
# SaucerSwap API Keys (optional, defaults provided)
SAUCERSWAP_MAINNET_API_KEY=your_mainnet_key
SAUCERSWAP_TESTNET_API_KEY=your_testnet_key

# Hedera Network Configuration
HEDERA_ACCOUNT_ID=0.0.123456
HEDERA_PRIVATE_KEY=your_private_key
```

### Rate Limiting and Caching

Both plugins implement:
- **Rate limiting**: 1 second between requests with exponential backoff
- **Caching**: 30 seconds for general data, 15 seconds for account data, 10 seconds for quotes
- **Retry logic**: Up to 3 retries with backoff

## Usage Examples

### DeFi Portfolio Analysis
```typescript
await agent.invoke({ 
  input: "Analyze my DeFi portfolio on Hedera including SaucerSwap pools and Bonzo lending positions" 
});
```

### Yield Farming Opportunities
```typescript
await agent.invoke({ 
  input: "Find the best yield opportunities across SaucerSwap and Bonzo Finance" 
});
```

### Market Analysis
```typescript
await agent.invoke({ 
  input: "Compare HBAR lending rates on Bonzo with HBAR/USDC pool APY on SaucerSwap" 
});
```

### Swap Quote Analysis
```typescript
await agent.invoke({ 
  input: "Get the best route to swap 500 HBAR to SAUCE and analyze price impact" 
});
```

## Integration

The DeFi plugins are automatically loaded when you include them in your agent configuration:

```typescript
import { 
  saucerSwapPlugin, 
  bonzoPlugin,
  saucerSwapPluginToolNames,
  bonzoPluginToolNames
} from './typescript/src/plugins';

// Include in your toolkit configuration
const toolkit = new HederaLangchainToolkit({
  client,
  configuration: {
    tools: [
      ...saucerSwapPluginToolNames,
      ...bonzoPluginToolNames,
      // ... other tools
    ],
    plugins: [
      saucerSwapPlugin,
      bonzoPlugin,
      // ... other plugins
    ],
  },
});
```

## Error Handling

The plugins include comprehensive error handling:
- API failures are gracefully handled with meaningful error messages
- Network detection automatically selects appropriate endpoints
- Cache failures fall back to fresh API calls
- Invalid parameters return structured error responses

## Future Enhancements

Potential future additions:
- Transaction execution capabilities for swaps and lending
- Historical data analysis and trending
- Advanced portfolio optimization recommendations
- Integration with additional Hedera DeFi protocols
- Real-time price alerts and notifications

---

*These DeFi plugins enable powerful AI-driven analysis and interaction with the Hedera DeFi ecosystem, providing users with comprehensive insights and automation capabilities.*



