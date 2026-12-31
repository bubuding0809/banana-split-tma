import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import {
  getAccessibleChat,
  getCallerId,
  getDebtsBetween,
  noteUnused,
} from "../caller.js";
import { run } from "../output.js";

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
        // The API does not check membership here, so this call is the check.
        await getAccessibleChat(trpc, chatId);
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
      "Posts in the Telegram group, so confirm with the user first. Only for money that is owed to the user. The names and the amount are looked up: it always says what the person really owes now. Pass --currency only if they owe in several.",
    examples: [
      "banana send-debt-reminder --chat-id 123456789 --debtor-id 123",
      "banana send-debt-reminder --chat-id 123456789 --debtor-id 123 --currency SGD",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID. Reminders need a user-level API key",
      },
      "debtor-id": {
        aliases: ["debtor-user-id"],
        type: "string",
        format: "id",
        description: "The user ID of the person to remind",
        required: true,
      },
      "creditor-id": {
        type: "string",
        format: "id",
        description:
          "The user ID of the person who is owed the money. Leave it out with a user-level API key: it is always that user",
      },
      currency: {
        type: "string",
        format: "currency",
        description:
          "Which debt to mention, as a 3-letter currency code. Only needed if they owe in several currencies",
      },
      amount: {
        type: "string",
        format: "amount",
        description:
          "Not needed. If given, it has to be what they owe now, or nothing is sent",
      },
      "debtor-name": {
        type: "string",
        description: "Not used any more. The name comes from the group",
      },
      "debtor-username": {
        type: "string",
        description: "Not used any more. The username comes from the group",
      },
      "creditor-name": {
        type: "string",
        description: "Not used any more. The name comes from the group",
      },
      "thread-id": {
        type: "string",
        format: "id",
        description: "Not used any more. The topic comes from the group",
      },
    },
    execute: (opts, trpc) =>
      run("send-debt-reminder", async () => {
        if (!opts["debtor-id"]) {
          throw new Error("Missing required option: --debtor-id");
        }
        const debtorId = Number(opts["debtor-id"]);
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );

        const callerId = await getCallerId(trpc);
        const creditorId =
          opts["creditor-id"] === undefined
            ? callerId
            : Number(opts["creditor-id"]);
        if (creditorId === null) {
          throw new Error(
            "--creditor-id is required, because this API key does not belong to a person"
          );
        }
        if (callerId !== null && creditorId !== callerId) {
          throw new Error(
            `You can only remind people about money they owe you. Your user ID is ${callerId}.`
          );
        }

        const chat = await getAccessibleChat(trpc, chatId);
        const debtor = chat.members.find((m) => m.id === debtorId);
        const creditor = chat.members.find((m) => m.id === creditorId);
        if (!debtor || !creditor) {
          throw new Error("Both people have to be members of this chat.");
        }

        const owed = await getDebtsBetween(trpc, chat, debtorId, creditorId);
        const [debt, ...others] = owed.filter(
          (d) => opts.currency === undefined || d.currency === opts.currency
        );
        if (!debt) {
          throw new Error(
            `${debtor.firstName} owes ${creditor.firstName} nothing${opts.currency ? ` in ${String(opts.currency)}` : ""} in this chat.`
          );
        }
        if (others.length > 0) {
          throw new Error(
            `They owe in several currencies: ${owed.map((d) => `${d.amount} ${d.currency}`).join(", ")}. Choose one with --currency.`
          );
        }
        if (
          opts.amount !== undefined &&
          Math.abs(Number(opts.amount) - debt.amount) > 0.01
        ) {
          throw new Error(
            `${debtor.firstName} owes ${debt.amount} ${debt.currency} now, not ${String(opts.amount)}. Leave out --amount to use that.`
          );
        }

        const messageId = await trpc.telegram.sendDebtReminderMessage.mutate({
          chatId,
          debtorUserId: debtorId,
          debtorName: debtor.firstName,
          debtorUsername: debtor.username ?? undefined,
          creditorName: creditor.firstName,
          amount: debt.amount,
          currency: debt.currency,
          threadId: chat.threadId ?? undefined,
        });
        return noteUnused(
          { messageId, amount: debt.amount, currency: debt.currency },
          opts,
          ["debtor-name", "debtor-username", "creditor-name", "thread-id"]
        );
      }),
  },
];
