# HASH LENS

## 🚀 Quick Start

**For Developers:** Want to run HashLens locally? Check out our comprehensive **[Development Guide (DEV.md)](./DEV.md)** for complete setup instructions, API keys, troubleshooting, and more.

**For Users:** Try the live demo at [HashLens](https://hedera-ai-assistant.vercel.app/) - just connect your Hedera wallet and start chatting with the AI agent!

---

Imagine sending "hey swap 999 usdc to HBAR every month on the 1st" on chat and you get the swaps done before you could blink twice or even rebalance my portfolio 60/40 HBAR/USDC! YAsss! No more opening multiple tabs, worrying about slippage etc, or even forcing yourself to save for your DCA (Dollar cost averaging).

Hash Lens is an AI powered DeFI Agent that simplifies complex defi actions into natural language commands. It's an intelligent system with a modular plugin system with cross chain data analytics with MCP adapters. 

- Built for **Hedera** Defi users  
- Using **Graph Protocol** to query cross-chain data  
---

## Try Now:

### Operation Flow:
- User connects wallet via WalletConnect.  
- Expresses intent in plain language (e.g., “send 1 HBAR to 0.0....”).  
- AI agent interprets, evaluates.  
- Strategy breakdown is shown step-by-step for review.  
- Transactions prepared with market analysis, slippage checks, risk metrics.  
- User approves & signs securely via wallet.  
- AI continues to monitor, optimize, and execute on conditions if scheduled.  

---

## Capabilities and Use Cases
- **Simple**: balance checks, transfers, bonzo finance markets.  
- **Multi-step strategies**: AI sequences swaps, lending, and staking for optimal yield.  
- **Cross-chain insights**: compare yields, monitor liquidity shifts, swap patterns.  

### Coming Soon

- **Automated**: recurring buys (DCA), conditional lending, scheduled rebalancing.  
- **Portfolio management**: rebalancing, diversification, risk-adjusted optimization.  

---

## Key Innovation:

### Advanced Plugin Architecture
- Built on a modular plugin system for flexible integrations.  
- Each plugin has a standardized schema and interface, making it easy to add new DeFi protocols.  
- **Bonzo Finance integration** demonstrates lending, borrowing, and collateral management.  
- Future-ready for **Strader DEX** (LSTs) and **SaucerSwap** (AMM, yield farming).  
- Plugins maintain consistent interaction patterns so the AI can adapt to any protocol seamlessly.  

---

### Cross-Chain Data Intelligence (via Model Context Protocol)
- Expands beyond Hedera with MCP adapters to access multi-chain data.  
- **The Graph Protocol Subgraphs** → Indexed, real-time blockchain data (liquidity, token movement, protocol stats).  
- **The Graph Token APIs** → Token details across ecosystems (pricing, volumes, cap, trends).  
- Enables market analysis, arbitrage insights, and cross-chain strategy comparisons.  
- Keeps Hedera at the center while giving users a broader DeFi view.  

---

### Advanced Transaction Management & Security
- **Wallet-first model**: private keys never leave the user.  
- **Dual modes**:  
  - Signature mode: AI prepares transactions, users sign via wallet.  
  - Autonomous mode: AI executes tasks while having the private key.  
- **Signature-based scheduling**: automate tasks like DCA, rebalancing, conditional trading.  
- **Risk-controlled operations**: transactions analyzed for cost, slippage, and security before execution.  
- **Server separation**: backend never gains direct transaction control unless the user asks for it.  

---

## User-Ready Frontend Interface
- **Conversational UI** powered by natural language.  
- Integrates with Hedera wallets through WalletConnect (**HashPack, Blade Wallet, WalletConnect standard**).  
- Real-time feedback: costs, status, risk warnings.  
- Abstracts complexity but still transparent about underlying blockchain steps.  

---

## Technical Arcitecture:
- **Microservices design**: separates frontend, AI, blockchain services, and data integrations.  
- **AI agent service**: interprets intent, chooses best DeFi operations.  
- **Plugin system**: modular and independent, integrated directly into hedera-agent-kit-js; each exposes schema for AI comprehension.  
- **Transaction management layer**: handles gas, slippage, retries, deferred execution.  
- **MCP data adapters**: standardized access to multi-chain market data.  
- **Frontend**: conversational UI + wallet connection.  
- **Backend**: orchestrates AI, blockchain ops, and different plugins.  

---

## Future Development and Ecosystem Expansion
- Rapid expansion possible due to modular plugins.  
- Upcoming:  
  - **Strader DEX** → trading automation, liquidity management.  
  - **SaucerSwap** → AMM strategies, farming optimization.  
- Cross-chain data sources to expand intelligence scope over time.  
- Knowledge Graph based on HCS-10 topic based communication has potential to be a huge data-economy

### Research Sources
- LLMs in finance: can speed workflows (research, reporting) but need provenance, explainability and guardrails for trustworthy adoption.  
  Source: [The Alan Turing Institute report 'The Impact of Large Language Models in Finance' (2024)](https://www.turing.ac.uk/sites/default/files/2024-06/the_impact_of_large_language_models_in_finance_-_towards_trustworthy_adoption_1.pdf). (turn0search8)

- The Graph — Q2 2025: 6.49B queries (new high).  
  Source: [Messari 'State of The Graph Q2 2025'](https://messari.io/report/state-of-the-graph-q2-2025). (turn0search10)

- Industry adoption: Nansen launched an AI trading chatbot (2025), signaling commercial interest in NL + on-chain analytics.  
  Source: [Axios / Nansen coverage](https://www.axios.com/2025/09/25/nansen-ai-crypto-trading-chatbot). (turn0news58 / turn0search18)



