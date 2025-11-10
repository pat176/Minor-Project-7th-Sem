import dotenv from 'dotenv';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { AgentExecutor, createStructuredChatAgent } from 'langchain/agents';
import { pull } from 'langchain/hub';
import { DynamicStructuredTool } from '@langchain/core/tools';
import { Client, PrivateKey, Transaction } from '@hashgraph/sdk';
import { BufferMemory } from 'langchain/memory';
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import type { ChatPromptTemplate } from '@langchain/core/prompts';
import { 
  HederaLangchainToolkit, 
  AgentMode,
  coreTokenPlugin,
  coreAccountPlugin,
  coreConsensusPlugin,
  coreQueriesPlugin,
  coreEVMPlugin,
  bonzoPlugin,
  coreTokenPluginToolNames,
  coreAccountPluginToolNames,
  coreConsensusPluginToolNames,
  coreQueriesPluginToolNames,
  coreEVMPluginToolNames,
  bonzoPluginToolNames,
} from 'hedera-agent-kit';

export interface AgentResponse {
  success: boolean;
  response: string;
  toolsUsed: string[];
  error?: string;
  metadata?: Record<string, any>;
  bytes?: any; // For transaction bytes in RETURN_BYTES mode
}

export interface AgentContext {
  userAddress: string;
  sessionId: string;
  preferences?: Record<string, any>;
  metadata?: Record<string, any>;
  network?: string; // Hedera network (mainnet, testnet, previewnet)
  source?: string;
  timestamp?: string;
  walletConnected?: boolean;
}

dotenv.config();


async function getMCPTools(): Promise<DynamicStructuredTool[]> {
  try {
    const mcpClient = new MultiServerMCPClient({
      "subgraph": {
        "command": "npx",
        "args": ["mcp-remote", "--header", "Authorization:${AUTH_HEADER}", "https://subgraphs.mcp.thegraph.com/sse"],
        "env": {
          "AUTH_HEADER": `Bearer ${process.env.GATEWAY_KEY}`
        }
      },
      "mcp-pinax": {
        "command": "npx",
        "args": ["@pinax/mcp", "--sse-url", "https://token-api.mcp.thegraph.com/sse"],
        "env": {
          "ACCESS_TOKEN": process.env.JWT_ACCESS_TOKEN!
        }
      }
    });

    return mcpClient.getTools();
  } catch (error) {
    console.warn('Failed to initialize MCP tools:', error);
    return [];
  }
}

// Helper function for extracting transaction bytes from agent responses
function extractBytesFromAgentResponse(response: any): any {
  if (
    response.intermediateSteps &&
    response.intermediateSteps.length > 0
  ) {
    // Check all intermediate steps for transaction bytes
    for (const step of response.intermediateSteps) {
      if (step.observation) {
        const obs = step.observation;
        try {
          // Only try to parse as JSON if it looks like JSON
          if (typeof obs === 'string' && (obs.trim().startsWith('{') || obs.trim().startsWith('['))) {
            const obsObj = JSON.parse(obs);
            if (obsObj.bytes) {
              return obsObj.bytes;
            }
          } else if (typeof obs === 'object' && obs.bytes) {
            // If it's already an object, check for bytes directly
            return obs.bytes;
          }
        } catch (e) {
          // Silently continue to next step if JSON parsing fails
          // This is expected for non-Hedera tools that return plain text
          continue;
        }
      }
    }
  }
  return undefined;
}

class HederaAgentService {
  private llm: ChatGoogleGenerativeAI;
  private client: Client;
  private agentExecutor: AgentExecutor | null = null;
  private memory: BufferMemory | null = null;
  private isInitialized = false;
  private hederaAgentToolkit: HederaLangchainToolkit | null = null;

  constructor() {
    // Initialize LLM
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) {
      throw new Error('GOOGLE_API_KEY environment variable is required');
    }
    
    this.llm = new ChatGoogleGenerativeAI({
      model: 'gemini-2.5-flash',
      apiKey,
    });

    // Initialize Hedera client - will be set dynamically per request
    this.client = Client.forMainnet(); // Default, but will be updated per request
  }

  private setClientForNetwork(network: string): void {
    const normalizedNetwork = network.toLowerCase();
    console.log(`🔄 Switching Hedera client to: ${normalizedNetwork}`);
    
    switch (normalizedNetwork) {
      case 'mainnet':
        this.client = Client.forMainnet();
        console.log('✅ Connected to Hedera Mainnet');
        break;
      case 'testnet':
        this.client = Client.forTestnet();
        console.log('✅ Connected to Hedera Testnet');
        break;
      case 'previewnet':
        this.client = Client.forPreviewnet();
        console.log('✅ Connected to Hedera Previewnet');
        break;
      default:
        console.warn(`⚠️ Unknown network: ${network}, defaulting to mainnet`);
        this.client = Client.forMainnet();
        console.log('✅ Connected to Hedera Mainnet (default)');
    }

    // Update the toolkit's client reference if it exists
    if (this.hederaAgentToolkit) {
      const hederaAPI = this.hederaAgentToolkit.getHederaAgentKitAPI();
      (hederaAPI as any).client = this.client as any;
      console.log('🔄 Updated toolkit client reference for network:', normalizedNetwork);
    }
  }

  async initialize(): Promise<void> {
    if (this.isInitialized) return;

    try {
      console.log('🤖 Initializing Hedera Agent Service...');

      // Get all the available tools
      const {
        CREATE_FUNGIBLE_TOKEN_TOOL,
        CREATE_NON_FUNGIBLE_TOKEN_TOOL,
        AIRDROP_FUNGIBLE_TOKEN_TOOL,
        MINT_NON_FUNGIBLE_TOKEN_TOOL,
        MINT_FUNGIBLE_TOKEN_TOOL,
      } = coreTokenPluginToolNames;

      const {
        TRANSFER_HBAR_TOOL,
      } = coreAccountPluginToolNames;

      const {
        CREATE_TOPIC_TOOL,
        SUBMIT_TOPIC_MESSAGE_TOOL,
      } = coreConsensusPluginToolNames;

      const {
        GET_HBAR_BALANCE_QUERY_TOOL,
        GET_ACCOUNT_QUERY_TOOL,
        GET_ACCOUNT_TOKEN_BALANCES_QUERY_TOOL,
        GET_TOPIC_MESSAGES_QUERY_TOOL,
      } = coreQueriesPluginToolNames;

      const {
        CREATE_ERC20_TOOL,
      } = coreEVMPluginToolNames;

      const {
        GET_BONZO_MARKET_INFO_TOOL,
        GET_BONZO_ACCOUNT_DASHBOARD_TOOL,
        GET_BONZO_PROTOCOL_STATS_TOOL,
        GET_BONZO_LENDING_RATES_TOOL,
        BONZO_DEPOSIT_TOOL,
        BONZO_WITHDRAW_TOOL,
        BONZO_APPROVE_TOOL,
      } = bonzoPluginToolNames;

            // Prepare Hedera toolkit (load all tools by default)
            this.hederaAgentToolkit = new HederaLangchainToolkit({
              client: this.client as any,
              configuration: {
                tools: [
                  CREATE_FUNGIBLE_TOKEN_TOOL,
                  CREATE_NON_FUNGIBLE_TOKEN_TOOL,
                  AIRDROP_FUNGIBLE_TOKEN_TOOL,
                  MINT_NON_FUNGIBLE_TOKEN_TOOL,
                  TRANSFER_HBAR_TOOL,
                  CREATE_TOPIC_TOOL,
                  SUBMIT_TOPIC_MESSAGE_TOOL,
                  GET_HBAR_BALANCE_QUERY_TOOL,
                  GET_ACCOUNT_QUERY_TOOL,
                  GET_ACCOUNT_TOKEN_BALANCES_QUERY_TOOL,
                  GET_TOPIC_MESSAGES_QUERY_TOOL,
                  MINT_FUNGIBLE_TOKEN_TOOL,
                  CREATE_ERC20_TOOL,
                  // DeFi Tools
                  GET_BONZO_MARKET_INFO_TOOL,
                  GET_BONZO_ACCOUNT_DASHBOARD_TOOL,
                  GET_BONZO_PROTOCOL_STATS_TOOL,
                  GET_BONZO_LENDING_RATES_TOOL,
                  BONZO_DEPOSIT_TOOL,
                  BONZO_WITHDRAW_TOOL,
                  BONZO_APPROVE_TOOL,
                ], // use an empty array if you want to load all tools
                context: {
                  mode: AgentMode.RETURN_BYTES,
                  // accountId will be set dynamically per request
                },
                plugins: [coreTokenPlugin, coreAccountPlugin, coreConsensusPlugin, coreQueriesPlugin, coreEVMPlugin, bonzoPlugin],
              },
            });

      // Load the structured chat prompt template
      const prompt = await pull<ChatPromptTemplate>('hwchase17/structured-chat-agent');

      // Fetch tools from toolkit
      const hederaTools = this.hederaAgentToolkit.getTools();
      const mcpTools = await getMCPTools();
      
      // Combine both types of tools for the agent
      const allTools = [...hederaTools, ...mcpTools];
      console.log(`🛠️ Loaded ${hederaTools.length} Hedera tools and ${mcpTools.length} MCP tools`);

      const agent = await createStructuredChatAgent({
        llm: this.llm,
        tools: allTools as any,
        prompt,
      });

      // In-memory conversation history
      this.memory = new BufferMemory({
        memoryKey: 'chat_history',
        inputKey: 'input',
        outputKey: 'output',
        returnMessages: true,
      });

      // Wrap everything in an executor that will maintain memory
      this.agentExecutor = new AgentExecutor({
        agent,
        tools: allTools as any,
        memory: this.memory,
        returnIntermediateSteps: true, // Enable for RETURN_BYTES mode
      });

      this.isInitialized = true;
      console.log('✅ Hedera Agent Service initialized successfully');
    } catch (error) {
      console.error('❌ Failed to initialize Hedera Agent Service:', error);
      throw error;
    }
  }

  async processMessage(
    message: string,
    context: AgentContext
  ): Promise<AgentResponse> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!this.agentExecutor) {
      throw new Error('Agent executor not initialized');
    }

    try {
      console.log(`💬 Processing message for user ${context.userAddress}: "${message}"`);

      // Extract network from context, default to mainnet
      const network = context.network || context.metadata?.network || 'mainnet';
      console.log('🌐 Using network from context:', network);
      
      // Set the client for the appropriate network
      this.setClientForNetwork(network);

      // Create enhanced input with user context for the LLM
      const enhancedInput = `User Account: ${context.userAddress}
Network: Hedera ${network.charAt(0).toUpperCase() + network.slice(1)}
Mode: Transaction bytes will be returned for wallet signing

User Query: ${message}

Please provide helpful information and prepare any necessary transactions for the user's account: ${context.userAddress} on ${network}`;

      // Execute agent with enhanced context
      const result = await this.agentExecutor.invoke({ 
        input: enhancedInput,
        // Add user context that tools can access
        userAccountId: context.userAddress,
        network: network
      });

      // Extract tools used from intermediate steps
      const toolsUsed: string[] = [];
      if (result.intermediateSteps) {
        for (const step of result.intermediateSteps) {
          if (step.action && step.action.tool) {
            toolsUsed.push(step.action.tool);
          }
        }
      }

      // Handle RETURN_BYTES mode - extract transaction bytes if present
      const bytes = extractBytesFromAgentResponse(result);
      
      const response: AgentResponse = {
        success: true,
        response: result.output || 'I processed your request successfully.',
        toolsUsed,
        metadata: {
          sessionId: context.sessionId,
          userAddress: context.userAddress,
          timestamp: new Date().toISOString(),
        },
      };

      // Add bytes to response if present
      if (bytes !== undefined) {
        response.bytes = bytes;
        console.log('🔐 Transaction bytes ready for signing');
        const realBytes = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.data);
        console.log('Bytes (hex):', realBytes.toString('hex'));
        console.log('Bytes (base64):', realBytes.toString('base64'));
      }

      console.log(`✅ Successfully processed message for user ${context.userAddress}`);
      return response;

    } catch (error) {
      console.error(`❌ Error processing message for user ${context.userAddress}:`, error);

      const errorResponse: AgentResponse = {
        success: false,
        response: 'I encountered an error while processing your request. Please try again or contact support if the issue persists.',
        toolsUsed: [],
        error: error instanceof Error ? error.message : 'Unknown error',
        metadata: {
          sessionId: context.sessionId,
          userAddress: context.userAddress,
          timestamp: new Date().toISOString(),
        },
      };

      return errorResponse;
    }
  }

  async getAvailableTools(): Promise<Array<{ name: string; description: string }>> {
    if (!this.isInitialized) {
      await this.initialize();
    }

    if (!this.agentExecutor) {
      return [];
    }

    return this.agentExecutor.tools.map((tool: any) => ({
      name: tool.name,
      description: tool.description,
    }));
  }

  isReady(): boolean {
    return this.isInitialized && this.agentExecutor !== null;
  }

  async healthCheck(): Promise<{ status: string; details: Record<string, any> }> {
    const details: Record<string, any> = {
      initialized: this.isInitialized,
      agentReady: this.agentExecutor !== null,
      hederaClient: !!this.client,
      llmConfigured: !!process.env.GOOGLE_API_KEY,
      timestamp: new Date().toISOString(),
    };

    const status = Object.values(details).every(value => 
      typeof value === 'boolean' ? value : true
    ) ? 'healthy' : 'unhealthy';

    return { status, details };
  }
}

// Export singleton instance
export const hederaAgentService = new HederaAgentService();

export default HederaAgentService;
