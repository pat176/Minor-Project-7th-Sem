import { HederaLangchainToolkit, AgentMode, coreTokenPlugin, coreAccountPlugin, coreConsensusPlugin, coreQueriesPlugin, coreTokenPluginToolNames, coreQueriesPluginToolNames, coreConsensusPluginToolNames, coreAccountPluginToolNames, coreEVMPluginToolNames, coreEVMPlugin, bonzoPlugin, bonzoPluginToolNames } from 'hedera-agent-kit';
import type { ChatPromptTemplate } from '@langchain/core/prompts';
import { MultiServerMCPClient } from "@langchain/mcp-adapters";
import { pull } from 'langchain/hub';
import { AgentExecutor, createStructuredChatAgent } from 'langchain/agents';
import { BufferMemory } from 'langchain/memory';
import { Client, PrivateKey, Transaction } from '@hashgraph/sdk';
import prompts from 'prompts';
import * as dotenv from 'dotenv';
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { DynamicStructuredTool } from '@langchain/core/tools';
dotenv.config();

async function getMCPTools(): Promise<DynamicStructuredTool[]> {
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
}

async function bootstrap(): Promise<void> {
  // Initialise Google Generative AI LLM
  const llm = new ChatGoogleGenerativeAI({
    model: 'gemini-2.5-flash',
  });

  // Hedera client setup (Testnet by default)
  const client = Client.forMainnet().setOperator(
    process.env.HEDERA_ACCOUNT_ID!,
    PrivateKey.fromStringECDSA(process.env.HEDERA_PRIVATE_KEY!),
  );

  // all the available tools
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
  const hederaAgentToolkit = new HederaLangchainToolkit({
    client,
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
        accountId: process.env.HEDERA_ACCOUNT_ID!,
      },
      plugins: [coreTokenPlugin, coreAccountPlugin, coreConsensusPlugin, coreQueriesPlugin, coreEVMPlugin, bonzoPlugin],
    },
  });

  // Load the structured chat prompt template
  const prompt = await pull<ChatPromptTemplate>('hwchase17/structured-chat-agent');

  // Fetch tools from toolkit
  const hederaTools = hederaAgentToolkit.getTools();
  const mcpTools = await getMCPTools();
  
  // Combine both types of tools for the agent
  const allTools = [...hederaTools, ...mcpTools];

  const agent = await createStructuredChatAgent({
    llm,
    tools: allTools,
    prompt,
  });

  // In-memory conversation history
  const memory = new BufferMemory({
    memoryKey: 'chat_history',
    inputKey: 'input',
    outputKey: 'output',
    returnMessages: true,
  });

  // Wrap everything in an executor that will maintain memory
  const agentExecutor = new AgentExecutor({
    agent,
    tools: allTools,
    memory,
    returnIntermediateSteps: true, // Enable for RETURN_BYTES mode
  });

  console.log('Hedera Agent CLI Chatbot — type "exit" to quit');

  while (true) {
    const { userInput } = await prompts({
      type: 'text',
      name: 'userInput',
      message: 'You',
    });

    // Handle early termination
    if (!userInput || ['exit', 'quit'].includes(userInput.trim().toLowerCase())) {
      console.log('Goodbye!');
      break;
    }

    try {
      const response = await agentExecutor.invoke({ input: userInput });
      // The structured-chat agent puts its final answer in `output`
      console.log(`AI: ${response?.output ?? response}`);
      
      // Handle RETURN_BYTES mode - extract transaction bytes if present
      const bytes = extractBytesFromAgentResponse(response);
      if (bytes !== undefined) {
        console.log('\n🔐 Transaction bytes ready for signing:');
        const realBytes = Buffer.isBuffer(bytes) ? bytes : Buffer.from(bytes.data);
        console.log('Bytes (hex):', realBytes.toString('hex'));
        console.log('Bytes (base64):', realBytes.toString('base64'));
        
        // Optionally, you can reconstruct and execute the transaction
        // Uncomment the lines below if you want to auto-execute transactions
        /*
        const tx = Transaction.fromBytes(realBytes);
        const result = await tx.execute(client);
        const receipt = await result.getReceipt(client);
        console.log('Transaction receipt:', receipt.status.toString());
        console.log('Transaction result:', result.transactionId.toString());
        */
      }
      // Note: No message when no bytes found - this is normal for query operations and MCP tools
    } catch (err) {
      console.error('Error:', err);
    }
  }
}

// Helper functions for extracting transaction bytes from agent responses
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

bootstrap().catch(err => {
  console.error('Fatal error during CLI bootstrap:', err);
  process.exit(1);
}).then(() => {
  process.exit(0);
});