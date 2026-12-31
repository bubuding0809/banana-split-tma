import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import { run, error } from "../output.js";

export const chatCommands: Command[] = [
  {
    name: "list-chats",
    description: "List all expense-tracking chats/groups",
    agentGuidance:
      "Use this to find the chat ID when the user doesn't provide one.",
    examples: ["banana list-chats"],
    options: {
      "exclude-types": {
        type: "string",
        description:
          "Comma-separated chat types to exclude (private,group,supergroup,channel,sender)",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("list-chats", async () => {
        const excludeTypes = opts["exclude-types"]
          ? (String(opts["exclude-types"]).split(",") as (
              | "private"
              | "group"
              | "supergroup"
              | "channel"
              | "sender"
            )[])
          : undefined;
        return trpc.chat.getAllChats.query({ excludeTypes });
      }),
  },

  {
    name: "get-chat",
    description: "Get detailed information about a specific chat/group",
    agentGuidance:
      "Use this to verify a chat exists or to get its base currency.",
    examples: ["banana get-chat --chat-id 123456789"],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("get-chat", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.chat.getChat.query({ chatId });
      }),
  },

  {
    name: "get-debts",
    description: "Get all outstanding debts in a chat",
    agentGuidance:
      "Use this to see all individual debts before simplification.",
    examples: ["banana get-debts --chat-id 123456789"],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      currencies: {
        type: "string",
        format: "currencies",
        description:
          "Comma-separated 3-letter currency codes to filter by (e.g. USD,SGD)",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("get-debts", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const currencies = opts.currencies
          ? String(opts.currencies).split(",")
          : undefined;
        return trpc.chat.getBulkChatDebts.query({ chatId, currencies });
      }),
  },

  {
    name: "get-simplified-debts",
    description:
      "Get optimized/simplified debt graph for a chat in a specific currency",
    agentGuidance:
      "Use this to see the most efficient way to settle all debts in a chat.",
    examples: [
      "banana get-simplified-debts --chat-id 123456789 --currency USD",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "3-letter currency code (e.g. USD, SGD) — required",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts.currency) {
        return error(
          "missing_option",
          "--currency is required",
          "get-simplified-debts"
        );
      }
      return run("get-simplified-debts", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.chat.getSimplifiedDebts.query({
          chatId,
          currency: String(opts.currency),
        });
      });
    },
  },

  {
    name: "update-chat-settings",
    description:
      "Update chat settings (debt simplification, base currency, notification toggles)",
    agentGuidance:
      "Use this to change how debts are calculated, the default currency, or notification preferences.",
    examples: [
      "banana update-chat-settings --chat-id 123456789 --debt-simplification true --base-currency USD",
      "banana update-chat-settings --chat-id 123456789 --notify-on-expense-update false",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      "debt-simplification": {
        type: "string",
        format: "boolean",
        description: "Enable/disable debt simplification (true/false)",
        required: false,
      },
      "base-currency": {
        type: "string",
        format: "currency",
        description: "Update default 3-letter currency code (e.g. USD)",
        required: false,
      },
      "notify-on-expense": {
        type: "string",
        format: "boolean",
        description: "Notify the chat when an expense is added (true/false)",
        required: false,
      },
      "notify-on-expense-update": {
        type: "string",
        format: "boolean",
        description:
          "Notify the chat when an expense is edited. Also overrides bulk-update-expenses summary notifications (true/false).",
        required: false,
      },
      "notify-on-settlement": {
        type: "string",
        format: "boolean",
        description:
          "Notify the chat when a settlement is recorded (true/false)",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("update-chat-settings", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        const updateData: {
          chatId: number;
          debtSimplificationEnabled?: boolean;
          baseCurrency?: string;
          notifyOnExpense?: boolean;
          notifyOnExpenseUpdate?: boolean;
          notifyOnSettlement?: boolean;
        } = { chatId };

        if (opts["debt-simplification"] !== undefined) {
          updateData.debtSimplificationEnabled =
            String(opts["debt-simplification"]) === "true";
        }
        if (opts["base-currency"] !== undefined) {
          updateData.baseCurrency = String(opts["base-currency"]);
        }
        if (opts["notify-on-expense"] !== undefined) {
          updateData.notifyOnExpense =
            String(opts["notify-on-expense"]) === "true";
        }
        if (opts["notify-on-expense-update"] !== undefined) {
          updateData.notifyOnExpenseUpdate =
            String(opts["notify-on-expense-update"]) === "true";
        }
        if (opts["notify-on-settlement"] !== undefined) {
          updateData.notifyOnSettlement =
            String(opts["notify-on-settlement"]) === "true";
        }

        if (Object.keys(updateData).length === 1) {
          throw new Error("At least one setting to update is required");
        }

        return trpc.chat.updateChat.mutate(updateData);
      }),
  },

  {
    name: "add-member",
    description:
      "Add an existing Banana Splitz user to a chat/group by Telegram username or numeric user ID",
    agentGuidance:
      "Use this when asked to add someone to a group. The person must already be a Banana Splitz user (have opened the bot or mini app once); otherwise they have to join via the bot/mini app themselves. Use --username: it is case-insensitive and the leading @ is optional. With a personal API key, --user-id only works for adding yourself. Provide exactly one of the two.",
    examples: [
      "banana add-member --chat-id 123456789 --username chastina",
      "banana add-member --chat-id 123456789 --user-id 987654321",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      username: {
        type: "string",
        description: "Telegram username of the user to add (with or without @)",
        required: false,
      },
      "user-id": {
        type: "string",
        format: "id",
        description: "Numeric Telegram user ID of the user to add",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      const username = opts.username as string | undefined;
      const userIdRaw = opts["user-id"] as string | undefined;
      if (!username && !userIdRaw) {
        return error(
          "missing_option",
          "Provide --username or --user-id",
          "add-member"
        );
      }
      if (username && userIdRaw) {
        return error(
          "invalid_option",
          "Provide only one of --username or --user-id",
          "add-member"
        );
      }
      if (userIdRaw && !/^\d+$/.test(String(userIdRaw))) {
        return error(
          "invalid_option",
          "--user-id must be a numeric Telegram user ID",
          "add-member"
        );
      }
      return run("add-member", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        if (username) {
          return trpc.chat.addMemberByUsername.mutate({
            chatId,
            username: String(username),
          });
        }
        return trpc.chat.addMember.mutate({
          chatId,
          userId: Number(userIdRaw),
        });
      });
    },
  },
];
