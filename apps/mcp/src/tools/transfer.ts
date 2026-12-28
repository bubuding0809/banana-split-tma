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
              `moved ${t.direction === "out" ? "to" : "from"} '${t.counterpartChatTitle}' (ID: ${t.counterpartChatId})${t.description ? `, "${t.description}"` : ""} [ID: ${t.id}${t.batchId ? `, combine batch: ${t.batchId}` : ""}]`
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
        "The user has to be one of the two people.",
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
        "Needs access to both groups.",
      inputSchema: {
        transfer_id: z.string().min(1).describe("The UUID of the transfer."),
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

  server.registerTool(
    "banana_get_combine_plan",
    {
      title: "Suggest How to Combine Debts",
      description:
        "Suggest how to bring the debts between the user and each other person together in one group that the user still uses, so there are fewer to settle. " +
        "Shows the debts before and after, per person and currency, with a plan ID. Also shows the last combine of the past day, if any. Changes nothing.",
      inputSchema: {
        user: z
          .number()
          .int()
          .positive()
          .optional()
          .describe(
            "Telegram user ID of one other person, to only look at the debts with them. Leave out for everyone."
          ),
      },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_combine_plan", async ({ user }) => {
      const [plan, last] = await Promise.all([
        trpc.debtTransfer.getCombinePlan.query({ counterpartyUserId: user }),
        trpc.debtTransfer.getCombined.query({}),
      ]);
      const lastLine = last
        ? `\n\nLast combine: ${last.count} transfer(s), ${last.canUndo ? "can be undone" : "can't be undone at once, the balances changed since"} (batch ID: ${last.batchId}).`
        : "";
      if (!plan.planId) return `There are no debts to combine.${lastLine}`;

      const list = (debts: (typeof plan.parts)[number]["before"]) =>
        debts.length === 0
          ? "all square"
          : debts
              .map(
                (d) =>
                  `${d.net > 0 ? `${d.name} owes the user` : `the user owes ${d.name}`} ${money(Math.abs(d.net), d.currency)} in '${d.chatTitle}' (ID: ${d.chatId})`
              )
              .join("; ");
      return (
        `**Preview, nothing is combined yet:**\n` +
        plan.parts
          .map(
            ({ before, after }) =>
              `- Now: ${list(before)}\n  After: ${list(after)}`
          )
          .join("\n") +
        `\n\nPlan ID: ${plan.planId}\n` +
        `Show this to the user and ask them to confirm before combining. The bot posts a message in the groups involved, unless they turned that off.` +
        lastLine
      );
    })
  );

  server.registerTool(
    "banana_combine_debts",
    {
      title: "Combine Debts",
      description:
        "Move the user's debts between groups exactly as a plan says, all at once or not at all. It does not settle anything or count as spending. " +
        "Fails and changes nothing if the balances are not what the plan showed. " +
        "The bot posts one message in each Telegram group involved, unless it turned that off. Can be undone while the balances stay the same.",
      inputSchema: {
        plan_id: z
          .string()
          .min(1)
          .describe("ID of the plan that the user saw and agreed to."),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_combine_debts", async ({ plan_id }) => {
      const { batchId, count } = await trpc.debtTransfer.combineDebts.mutate({
        planId: plan_id,
      });
      return `Combined with ${count} transfer(s).\nBatch ID, to undo it: ${batchId}`;
    })
  );

  server.registerTool(
    "banana_undo_combine_debts",
    {
      title: "Undo Combined Debts",
      description:
        "Undo everything that one combine moved, so each debt goes back to the group it came from. " +
        "Only works for the person who combined, and fails without changing anything if the balances of those debts changed since. " +
        "The bot's messages in the Telegram groups are changed to say that it was undone.",
      inputSchema: {
        batch_id: z.string().min(1).describe("The batch UUID of the combine."),
      },
      annotations: { ...DELETES, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_undo_combine_debts", async ({ batch_id }) => {
      const { undone } = await trpc.debtTransfer.undoCombine.mutate({
        batchId: batch_id,
      });
      return `Undone: ${undone} transfer(s). Each debt is back in the group it came from.`;
    })
  );
}
