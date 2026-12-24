import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import {
  ADDS,
  DELETES,
  MESSAGES_PEOPLE,
  READ_ONLY,
  toolHandler,
} from "./utils.js";
import {
  assertCallerIsParty,
  getAccessibleChat,
  resolveChatId,
} from "../scope.js";
import {
  formatDate,
  money,
  nameLookup,
  newestPage,
  timezoneOf,
} from "./format.js";
import * as input from "./schemas.js";

export function registerTransferTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_transfers",
    {
      title: "List Debt Transfers",
      description:
        "List the debts that were moved into or out of a group, newest first, with the other group and the transfer ID.",
      inputSchema: { chat_id: input.chatId, ...input.paging },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_transfers", async ({ chat_id, limit, offset }) => {
      const chatId = await resolveChatId(trpc, chat_id);
      const [chat, transfers] = await Promise.all([
        getAccessibleChat(trpc, chatId),
        trpc.debtTransfer.getAllByChat.query({ chatId }),
      ]);
      if (transfers.length === 0) return "No transfers found.";
      const name = nameLookup(chat.members);
      const page = newestPage(transfers, { limit, offset });
      return (
        `**Transfers (${page.heading}):**\n` +
        page.rows
          .map(
            (t) =>
              `- ${formatDate(t.date, timezoneOf(chat))} ${name(t.debtorId)} owes ${name(t.creditorId)} ${money(t.amount, t.currency)}, ` +
              `moved ${t.direction === "out" ? "to" : "from"} '${t.counterpartChatTitle}' (ID: ${t.counterpartChatId})${t.description ? `, "${t.description}"` : ""} [ID: ${t.id}]`
          )
          .join("\n")
      );
    })
  );

  server.registerTool(
    "banana_create_transfer",
    {
      title: "Move a Debt to Another Group",
      description:
        "Move a debt between two people from one group to another, so they can settle it in one place. It does not settle anything or count as spending. " +
        "Both people must be in both groups, and the debtor must owe at least this much in the first group. " +
        "The bot announces it in both Telegram groups unless they turned that off. " +
        "Needs the user's own API key, and the user has to be one of the two people.",
      inputSchema: {
        from_chat_id: z
          .number()
          .int()
          .describe("Chat ID of the group the debt is in now."),
        to_chat_id: z
          .number()
          .int()
          .describe("Chat ID of the group to move the debt to."),
        debtor_id: input.userId("Who owes the money"),
        creditor_id: input.userId("Who is owed the money"),
        amount: input.amount("How much of the debt to move."),
        currency: input.currency("Currency of the debt"),
        description: z
          .string()
          .max(255)
          .optional()
          .describe("Optional note about the transfer."),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_create_transfer", async (args) => {
      await assertCallerIsParty(trpc, [args.debtor_id, args.creditor_id]);
      const transfer = await trpc.debtTransfer.createTransfer.mutate({
        sourceChatId: args.from_chat_id,
        targetChatId: args.to_chat_id,
        debtorId: args.debtor_id,
        creditorId: args.creditor_id,
        amount: args.amount,
        currency: args.currency,
        description: args.description,
      });
      return `Moved ${money(transfer.sourceAmount, transfer.sourceCurrency)} that user ${transfer.debtorId} owes user ${transfer.creditorId} from group ${transfer.sourceChatId} to group ${transfer.targetChatId}.\nTransfer ID: ${transfer.id}`;
    })
  );

  server.registerTool(
    "banana_delete_transfer",
    {
      title: "Undo a Debt Transfer",
      description:
        "Permanently delete a debt transfer. The debt goes back to the group it came from and leaves the other one, so balances change in both. This cannot be undone. " +
        "Confirm the exact transfer with the user first. Needs access to both groups.",
      inputSchema: {
        transfer_id: z
          .string()
          .min(1)
          .describe("The transfer UUID, from banana_list_transfers."),
      },
      annotations: DELETES,
    },
    toolHandler("banana_delete_transfer", async ({ transfer_id }) => {
      await trpc.debtTransfer.deleteTransfer.mutate({
        transferId: transfer_id,
      });
      return `Deleted transfer ${transfer_id}. The debt is back in its original group.`;
    })
  );
}
