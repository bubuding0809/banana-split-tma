import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import { run, error } from "../output.js";

export const reminderCommands: Command[] = [
  {
    name: "send-group-reminder",
    description:
      "Send a reminder message to a Telegram group about outstanding debts",
    agentGuidance:
      "Posts in the Telegram group, so confirm with the user first.",
    examples: ["banana send-group-reminder --chat-id 123456789"],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID. Reminders need a user-level API key",
      },
    },
    execute: (opts, trpc) =>
      run("send-group-reminder", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        // The tRPC input schema expects a string chatId
        return trpc.telegram.sendGroupReminderMessage.mutate({
          chatId: chatId.toString(),
        });
      }),
  },
  {
    name: "send-debt-reminder",
    description: "Send an individual debt reminder message in a Telegram group",
    agentGuidance:
      "Posts in the Telegram group, so confirm with the user first. The amount is posted as you give it, so take it from get-debts or get-simplified-debts, and always pass --currency.",
    examples: [
      "banana send-debt-reminder --chat-id 123456789 --debtor-user-id 123 --debtor-name Bob --creditor-name Alice --amount 50 --currency SGD",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID. Reminders need a user-level API key",
      },
      "debtor-user-id": {
        type: "string",
        format: "id",
        description: "The numeric user ID of the debtor",
        required: true,
      },
      "debtor-name": {
        type: "string",
        description: "The name of the debtor",
        required: true,
      },
      "debtor-username": {
        type: "string",
        description: "The username of the debtor (optional)",
      },
      "creditor-name": {
        type: "string",
        description: "The name of the creditor",
        required: true,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "The amount owed",
        required: true,
      },
      currency: {
        type: "string",
        format: "currency",
        description:
          "The 3-letter currency code. Always pass it: the default may not be the currency of the debt",
      },
      "thread-id": {
        type: "string",
        format: "id",
        description: "The message thread ID (optional)",
      },
    },
    execute: (opts, trpc) =>
      run("send-debt-reminder", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        if (!opts["debtor-user-id"]) {
          throw new Error("Missing required option: --debtor-user-id");
        }
        if (!opts["debtor-name"]) {
          throw new Error("Missing required option: --debtor-name");
        }
        if (!opts["creditor-name"]) {
          throw new Error("Missing required option: --creditor-name");
        }
        if (!opts["amount"]) {
          throw new Error("Missing required option: --amount");
        }

        const input: any = {
          chatId: Number(chatId),
          debtorUserId: Number(opts["debtor-user-id"]),
          debtorName: opts["debtor-name"] as string,
          creditorName: opts["creditor-name"] as string,
          amount: parseFloat(opts["amount"] as string),
        };

        if (opts["debtor-username"]) {
          input.debtorUsername = opts["debtor-username"] as string;
        }
        if (opts["currency"]) {
          input.currency = opts["currency"] as string;
        }
        if (opts["thread-id"]) {
          input.threadId = Number(opts["thread-id"]);
        }

        return trpc.telegram.sendDebtReminderMessage.mutate(input);
      }),
  },
];
