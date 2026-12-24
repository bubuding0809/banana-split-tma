import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TrpcClient } from "../client.js";
import { registerChatTools } from "./chat.js";
import { registerCurrencyTools } from "./currency.js";
import { registerExpenseTools } from "./expense.js";
import { registerSettlementTools } from "./settlement.js";
import { registerSnapshotTools } from "./snapshot.js";

/** Registers every tool, so that a new group of tools is added only here. */
export function registerAllTools(server: McpServer, trpc: TrpcClient): void {
  registerChatTools(server, trpc);
  registerCurrencyTools(server, trpc);
  registerExpenseTools(server, trpc);
  registerSettlementTools(server, trpc);
  registerSnapshotTools(server, trpc);
}
