import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { TrpcClient } from "../client.js";
import { resolveChatId } from "../scope.js";
import { READ_ONLY, toolHandler } from "./utils.js";
import * as input from "./schemas.js";

export function registerCategoryTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_categories",
    {
      title: "List Categories",
      description:
        "List the expense categories a group can use, both the built-in ones and its own. " +
        "Use it to get the category ID for creating, updating or filtering expenses.",
      inputSchema: { chat_id: input.chatId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_categories", async ({ chat_id }) => {
      const { items } = await trpc.category.listByChat.query({
        chatId: await resolveChatId(trpc, chat_id),
      });
      return items
        .map(
          (c) =>
            `- ${c.emoji} ${c.title} [ID: ${c.id}]${c.hidden ? " (hidden in the app)" : ""}`
        )
        .join("\n");
    })
  );
}
