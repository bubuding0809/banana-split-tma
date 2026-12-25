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
import { getDebtsAsShown } from "./debts.js";
import * as input from "./schemas.js";

const OWN_DEBTS_ONLY = "The user has to be one of the two people.";

type Chat = Awaited<ReturnType<typeof getAccessibleChat>>;

/** The bot only announces a settlement if it is given both names. */
const announcement = (chat: Chat, senderId: number, receiverId: number) => {
  const creditor = chat.members.find((m) => m.id === receiverId);
  const debtor = chat.members.find((m) => m.id === senderId);
  return {
    creditorName: creditor?.firstName ?? `User ${receiverId}`,
    creditorUsername: creditor?.username ?? undefined,
    debtorName: debtor?.firstName ?? `User ${senderId}`,
    threadId: chat.threadId,
  };
};

export function registerSettlementTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_settlements",
    {
      title: "List Settlements",
      description:
        "List the payments people recorded to settle debts in a group, newest first, with who paid whom, amount, date and ID.",
      inputSchema: {
        chat_id: input.chatId,
        currency: input
          .currency("Only settlements in this currency")
          .optional(),
        ...input.paging,
      },
      annotations: READ_ONLY,
    },
    toolHandler(
      "banana_list_settlements",
      async ({ chat_id, currency, limit, offset }) => {
        const chatId = await resolveChatId(trpc, chat_id);
        const [chat, settlements] = await Promise.all([
          getAccessibleChat(trpc, chatId),
          trpc.settlement.getSettlementByChat.query({ chatId, currency }),
        ]);
        if (settlements.length === 0) return "No settlements found.";
        const name = nameLookup(chat.members);
        const page = newestPage(settlements, { limit, offset });
        return (
          `**Settlements (${page.heading}):**\n` +
          page.rows
            .map(
              (s) =>
                `- ${formatDate(s.date, timezoneOf(chat))} ${name(s.senderId)} paid ${name(s.receiverId)} ${money(s.amount, s.currency)}${s.description ? `, "${s.description}"` : ""} [ID: ${s.id}]`
            )
            .join("\n")
        );
      }
    )
  );

  server.registerTool(
    "banana_create_settlement",
    {
      title: "Record a Settlement",
      description:
        "Record that one person paid another back, e.g. 'I paid Bob back 50'. It lowers the debt between them, it does not move any money. " +
        "Check who owes whom with banana_get_net_share first. The bot announces it in the Telegram group unless the group turned that off. " +
        `To clear several currencies at once, use banana_settle_all_debts. ${OWN_DEBTS_ONLY}`,
      inputSchema: {
        chat_id: input.chatId,
        sender_id: input.userId("Who paid"),
        receiver_id: input.userId("Who received the money"),
        amount: input.amount("The amount that was paid."),
        currency: input
          .currency("Currency paid. Defaults to the group's base currency")
          .optional(),
        description: z
          .string()
          .max(255)
          .optional()
          .describe("Optional note about the payment."),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_create_settlement", async (args) => {
      const { sender_id, receiver_id } = args;
      const chatId = await resolveChatId(trpc, args.chat_id);
      await assertCallerIsParty(trpc, [sender_id, receiver_id]);
      const chat = await getAccessibleChat(trpc, chatId);
      const settlement = await trpc.settlement.createSettlement.mutate({
        chatId,
        senderId: sender_id,
        receiverId: receiver_id,
        amount: args.amount,
        currency: args.currency,
        description: args.description,
        sendNotification: true,
        ...announcement(chat, sender_id, receiver_id),
      });
      const name = nameLookup(chat.members);
      return `Recorded in '${chat.title}': ${name(sender_id)} paid ${name(receiver_id)} ${money(settlement.amount, settlement.currency)}.\nSettlement ID: ${settlement.id}`;
    })
  );

  server.registerTool(
    "banana_settle_all_debts",
    {
      title: "Settle Everything Between Two People in a Group",
      description:
        "Record that one person has paid another everything they owe in ONE group, in every currency at once. " +
        "Call it without confirm first: that only shows what would be settled. Show this to the user, and call it again with confirm: true only after they agree. " +
        "Leave out balances to settle exactly what is owed now. " +
        "Only records that money changed hands, it does not move any. The bot announces each currency in the Telegram group unless the group turned that off. " +
        `For all shared groups at once, use banana_settle_all_with. ${OWN_DEBTS_ONLY}`,
      inputSchema: {
        chat_id: input.chatId,
        sender_id: input.userId("Who owed the money and paid it"),
        receiver_id: input.userId("Who was owed the money"),
        balances: z
          .array(
            z.object({
              currency: input.currency("Currency of this balance"),
              amount: input.amount("Amount paid in this currency."),
            })
          )
          .min(1)
          .optional()
          .describe(
            "Amounts to settle, one for each currency. Leave out to settle everything the sender owes the receiver."
          ),
        confirm: z
          .boolean()
          .default(false)
          .describe(
            "False shows a preview and changes nothing. True records the settlements."
          ),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE, destructiveHint: true },
    },
    toolHandler("banana_settle_all_debts", async (args) => {
      const { sender_id, receiver_id } = args;
      const chatId = await resolveChatId(trpc, args.chat_id);
      await assertCallerIsParty(trpc, [sender_id, receiver_id]);
      const chat = await getAccessibleChat(trpc, chatId);
      const name = nameLookup(chat.members);
      const balances =
        args.balances ??
        (await getDebtsAsShown(trpc, chat))
          .filter(
            (d) => d.debtorId === sender_id && d.creditorId === receiver_id
          )
          .map(({ currency, amount }) => ({ currency, amount }));
      if (balances.length === 0) {
        throw new Error(
          `${name(sender_id)} owes ${name(receiver_id)} nothing in this group.`
        );
      }
      if (!args.confirm) {
        return (
          `**Preview, nothing is settled yet.** This would record in '${chat.title}' that ${name(sender_id)} paid ${name(receiver_id)}:\n` +
          balances.map((b) => `- ${money(b.amount, b.currency)}`).join("\n") +
          `\nAsk the user to confirm, then call this again with confirm: true${args.balances ? " and the same balances" : ""}.`
        );
      }
      const { settlements } = await trpc.settlement.settleAllDebts.mutate({
        chatId,
        senderId: sender_id,
        receiverId: receiver_id,
        balances,
        ...announcement(chat, sender_id, receiver_id),
      });
      return (
        `Recorded in '${chat.title}': ${name(sender_id)} paid ${name(receiver_id)}\n` +
        settlements
          .map(
            (s) => `- ${money(s.amount, s.currency)} [Settlement ID: ${s.id}]`
          )
          .join("\n")
      );
    })
  );

  server.registerTool(
    "banana_delete_settlement",
    {
      title: "Delete Settlement",
      description:
        "Permanently delete a recorded settlement, which brings the debt back, and remove the bot's message about it. This cannot be undone. " +
        "Confirm the exact settlement with the user first.",
      inputSchema: {
        settlement_id: z
          .string()
          .min(1)
          .describe("The settlement UUID, from banana_list_settlements."),
      },
      annotations: DELETES,
    },
    toolHandler("banana_delete_settlement", async ({ settlement_id }) => {
      const result = await trpc.settlement.deleteSettlement.mutate({
        settlementId: settlement_id,
      });
      return `${result.message}. Settlement ID: ${settlement_id}`;
    })
  );
}
