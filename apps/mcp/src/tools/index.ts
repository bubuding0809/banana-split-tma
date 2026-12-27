import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { z } from "zod";
import type { TrpcClient } from "../client.js";
import { registerCategoryTools } from "./category.js";
import { registerChatTools } from "./chat.js";
import { registerCurrencyTools } from "./currency.js";
import { registerExpenseTools } from "./expense.js";
import { registerMeTools } from "./me.js";
import { registerRecurringTools } from "./recurring.js";
import { registerReminderTools } from "./reminder.js";
import { registerSettlementTools } from "./settlement.js";
import { registerSnapshotTools } from "./snapshot.js";
import { registerTransferTools } from "./transfer.js";
import { readableInput } from "./utils.js";

/** Registers every tool, so that a new group of tools is added only here. */
export function registerAllTools(server: McpServer, trpc: TrpcClient): void {
  const registerTool = server.registerTool.bind(server);
  server.registerTool = ((name, config, handler) => {
    const shape = config.inputSchema as z.ZodRawShape | undefined;
    // A tool without input stays as it is, or its listed schema changes.
    const inputSchema =
      shape && Object.keys(shape).length > 0 ? readableInput(shape) : shape;
    return registerTool(
      name,
      {
        ...config,
        inputSchema: inputSchema as typeof config.inputSchema,
        // Claude's directory reads the title from the annotations.
        annotations: { title: config.title, ...config.annotations },
      },
      handler
    );
  }) as typeof server.registerTool;

  registerChatTools(server, trpc);
  registerMeTools(server, trpc);
  registerExpenseTools(server, trpc);
  registerCategoryTools(server, trpc);
  registerRecurringTools(server, trpc);
  registerSettlementTools(server, trpc);
  registerTransferTools(server, trpc);
  registerSnapshotTools(server, trpc);
  registerReminderTools(server, trpc);
  registerCurrencyTools(server, trpc);
}
