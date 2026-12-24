import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import {
  ADDS,
  OVERWRITES,
  READ_ONLY,
  textResult,
  toolHandler,
} from "./utils.js";
import {
  getAccessibleChat,
  getCaller,
  getScope,
  resolveChatId,
} from "../scope.js";
import { fullName, money, nameLookup } from "./format.js";
import * as input from "./schemas.js";

export function registerChatTools(server: McpServer, trpc: TrpcClient) {
  server.registerTool(
    "banana_list_chats",
    {
      title: "List Groups",
      description:
        "List the user's Banana Split groups, with chat ID, title, type and base currency, and who the user is. " +
        "Start here: nearly every other tool needs a chat ID, and 'I' or 'me' needs the user's own ID.",
      inputSchema: {
        exclude_types: z
          .array(
            z.enum(["private", "group", "supergroup", "channel", "sender"])
          )
          .optional()
          .describe(
            "Chat types to leave out, e.g. ['private'] to see only groups."
          ),
      },
      annotations: READ_ONLY,
    },
    toolHandler("banana_list_chats", async ({ exclude_types }) => {
      const line = (c: {
        id: number;
        title: string;
        type: string;
        baseCurrency: string;
      }) =>
        `- **${c.title}** (ID: ${c.id}, type: ${c.type}, currency: ${c.baseCurrency})`;

      const scope = await getScope(trpc);
      if (scope.scoped && scope.chatId !== null) {
        const chat = await trpc.chat.getChat.query({ chatId: scope.chatId });
        return `This API key is scoped to a single chat:\n${line(chat)}`;
      }

      const [caller, chats] = await Promise.all([
        getCaller(trpc),
        trpc.chat.getAllChats.query({ excludeTypes: exclude_types }),
      ]);
      const you = caller
        ? `You are ${fullName(caller)} (user ID: ${caller.id}).\n`
        : "";
      return you + (chats.map(line).join("\n") || "No chats found.");
    })
  );

  server.registerTool(
    "banana_get_chat",
    {
      title: "Get Group Details",
      description:
        "Get one group's members and settings: base currency, timezone, debt simplification and notifications. " +
        "Use it to turn people's names into the user IDs that other tools need.",
      inputSchema: { chat_id: input.chatId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_chat", async ({ chat_id }) => {
      const chat = await getAccessibleChat(
        trpc,
        await resolveChatId(trpc, chat_id)
      );
      const onOff = (value: boolean) => (value ? "on" : "off");
      const members = chat.members
        .map(
          (m) =>
            `  - ${fullName(m)}${m.username ? ` (@${m.username})` : ""} [ID: ${m.id}]`
        )
        .join("\n");
      return (
        `**${chat.title}** (ID: ${chat.id})\n` +
        `Type: ${chat.type}\n` +
        `Base Currency: ${chat.baseCurrency}\n` +
        `Timezone: ${chat.timezone ?? "not set"}\n` +
        `Debt Simplification: ${chat.debtSimplificationEnabled ? "Enabled" : "Disabled"}\n` +
        `Notifications: new expense ${onOff(chat.notifyOnExpense)}, edited expense ${onOff(chat.notifyOnExpenseUpdate)}, settlement ${onOff(chat.notifyOnSettlement)}\n` +
        `Members (${chat.members.length}):\n${members}`
      );
    })
  );

  server.registerTool(
    "banana_get_chat_debts",
    {
      title: "Get Group Debts",
      description:
        "Get who owes whom in one group, for every pair of people and every currency. " +
        "If debt simplification is on for the group, the app shows the shorter list from banana_get_simplified_debts instead. " +
        "For the user's own balances in all groups, use banana_list_my_balances.",
      inputSchema: {
        chat_id: input.chatId,
        currencies: z
          .array(z.string().trim().length(3).toUpperCase())
          .optional()
          .describe(
            "Only show debts in these currencies (3-letter codes, e.g. ['USD','SGD'])."
          ),
      },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_chat_debts", async ({ chat_id, currencies }) => {
      const chatId = await resolveChatId(trpc, chat_id);
      const [chat, { debts }] = await Promise.all([
        getAccessibleChat(trpc, chatId),
        trpc.chat.getBulkChatDebts.query({ chatId, currencies }),
      ]);
      if (debts.length === 0) return "No outstanding debts in this chat.";
      const name = nameLookup(chat.members);
      const note = chat.debtSimplificationEnabled
        ? "\nDebt simplification is on, so the app shows the result of banana_get_simplified_debts."
        : "";
      return (
        `**Outstanding Debts:**\n` +
        debts
          .map(
            (d) =>
              `- ${name(d.debtorId)} owes ${name(d.creditorId)}: ${money(d.amount, d.currency)}`
          )
          .join("\n") +
        note
      );
    })
  );

  server.registerTool(
    "banana_get_simplified_debts",
    {
      title: "Get Simplified Debts",
      description:
        "Get the fewest payments that would settle a whole group in one currency. " +
        "Use it to answer 'what is the easiest way to settle up?', or for any group that has debt simplification on.",
      inputSchema: {
        chat_id: input.chatId,
        currency: input.currency("The currency to settle"),
      },
      annotations: READ_ONLY,
    },
    toolHandler(
      "banana_get_simplified_debts",
      async ({ chat_id, currency }) => {
        const result = await trpc.chat.getSimplifiedDebts.query({
          chatId: await resolveChatId(trpc, chat_id),
          currency,
        });
        const name = nameLookup(result.chatMembers);
        const debts = result.simplifiedDebts
          .map(
            (d) =>
              `- ${name(d.fromUserId)} -> ${name(d.toUserId)}: ${money(d.amount, currency)}`
          )
          .join("\n");
        const stats = result.transactionReduction;
        return (
          `**Simplified Debts (${currency}):**\n${debts || "No debts."}\n\n` +
          `**Payments needed:** ${stats.simplified} instead of ${stats.original}`
        );
      }
    )
  );

  server.registerTool(
    "banana_update_chat_settings",
    {
      title: "Update Group Settings",
      description:
        "Change a group's settings for everyone in it: base currency, debt simplification, and which events the bot announces in the Telegram group. " +
        "Settings you leave out stay as they are. Changing the base currency does not convert existing expenses.",
      inputSchema: {
        chat_id: input.chatId,
        debt_simplification_enabled: z
          .boolean()
          .optional()
          .describe(
            "Whether the group's debts are reduced to the fewest payments."
          ),
        base_currency: input.currency("New default currency").optional(),
        notify_on_expense: z
          .boolean()
          .optional()
          .describe("Announce new expenses in the group."),
        notify_on_expense_update: z
          .boolean()
          .optional()
          .describe(
            "Announce edited expenses in the group. Also applies to bulk updates."
          ),
        notify_on_settlement: z
          .boolean()
          .optional()
          .describe("Announce settlements in the group."),
      },
      annotations: OVERWRITES,
    },
    toolHandler("banana_update_chat_settings", async (args) => {
      const changes = {
        debtSimplificationEnabled: args.debt_simplification_enabled,
        baseCurrency: args.base_currency,
        notifyOnExpense: args.notify_on_expense,
        notifyOnExpenseUpdate: args.notify_on_expense_update,
        notifyOnSettlement: args.notify_on_settlement,
      };
      if (Object.values(changes).every((value) => value === undefined)) {
        throw new Error("Give at least one setting to change.");
      }
      const chat = await trpc.chat.updateChat.mutate({
        chatId: await resolveChatId(trpc, args.chat_id),
        ...changes,
      });
      return (
        `Updated settings for '${chat.title}' (ID: ${chat.id}). They are now:\n` +
        `- Base Currency: ${chat.baseCurrency}\n` +
        `- Debt Simplification: ${chat.debtSimplificationEnabled ? "Enabled" : "Disabled"}\n` +
        `- Announce new expenses: ${chat.notifyOnExpense}\n` +
        `- Announce edited expenses: ${chat.notifyOnExpenseUpdate}\n` +
        `- Announce settlements: ${chat.notifyOnSettlement}`
      );
    })
  );

  server.registerTool(
    "banana_add_member",
    {
      title: "Add Group Member",
      description:
        "Add someone who already uses Banana Split to a group, by Telegram username. " +
        "They will be able to see and change all of the group's expenses, and there is no tool to remove them, so confirm the person with the user first. " +
        "Someone who has never opened the bot or mini app has to do that before they can be added.",
      inputSchema: {
        chat_id: input.chatId,
        username: z
          .string()
          .min(1)
          .optional()
          .describe("Their Telegram username, with or without the @."),
        user_id: z
          .number()
          .int()
          .positive()
          .optional()
          .describe(
            "Their numeric Telegram user ID. Only works with an API key that belongs to the group. Otherwise use username."
          ),
      },
      annotations: ADDS,
    },
    toolHandler("banana_add_member", async ({ chat_id, username, user_id }) => {
      if ((username === undefined) === (user_id === undefined)) {
        throw new Error("Give either username or user_id, not both.");
      }
      const chatId = await resolveChatId(trpc, chat_id);
      if (username !== undefined) {
        const added = await trpc.chat.addMemberByUsername.mutate({
          chatId,
          username,
        });
        return `Added ${added.firstName} (${added.userId}) to group ${added.chatId}.`;
      }
      // With a user key the API only allows adding yourself by ID, to any chat
      // at all. That is for the app's own sign-up, not for this tool.
      if (user_id === undefined || (await getCaller(trpc))) {
        return textResult(
          "Error in banana_add_member: You can only add people by username. Ask for their Telegram username and use that.",
          true
        );
      }
      const chat = await trpc.chat.addMember.mutate({
        chatId,
        userId: user_id,
      });
      return `Added user ${user_id} to '${chat.title}' (ID: ${chat.id}).`;
    })
  );
}
