import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import {
  announcement,
  assertCallerIsParty,
  getAccessibleChat,
  getDebtsBetween,
  noteUnused,
} from "../caller.js";
import { run, error } from "../output.js";

export const settlementCommands: Command[] = [
  {
    name: "list-settlements",
    description: "List all debt settlements in a chat",
    agentGuidance: "Use this to see past payments between users.",
    examples: ["banana list-settlements --chat-id 123456789"],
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
        description: "Filter by 3-letter currency code",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("list-settlements", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.settlement.getSettlementByChat.query({
          chatId,
          currency: opts.currency ? String(opts.currency) : undefined,
        });
      }),
  },

  {
    name: "create-settlement",
    description: "Record a debt settlement/payment between two users",
    agentGuidance:
      "Use this when a user says 'I paid back $50 to Bob'. Always use get-net-share first to verify the debt. With a user-level API key, the user has to be the sender or the receiver.",
    examples: [
      "banana create-settlement --sender-id 123 --receiver-id 456 --amount 50 --currency USD",
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      "sender-id": {
        type: "string",
        format: "id",
        description: "The user ID who is paying the debt",
        required: true,
      },
      "receiver-id": {
        type: "string",
        format: "id",
        description: "The user ID who is receiving the payment",
        required: true,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "The amount being paid",
        required: true,
      },
      currency: {
        type: "string",
        format: "currency",
        description: "3-letter currency code (defaults to chat base currency)",
        required: false,
      },
      description: {
        type: "string",
        description: "Optional note about the settlement",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["sender-id"]) {
        return error(
          "missing_option",
          "--sender-id is required",
          "create-settlement"
        );
      }
      if (!opts["receiver-id"]) {
        return error(
          "missing_option",
          "--receiver-id is required",
          "create-settlement"
        );
      }
      if (!opts.amount) {
        return error(
          "missing_option",
          "--amount is required",
          "create-settlement"
        );
      }

      return run("create-settlement", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const senderId = Number(opts["sender-id"]);
        const receiverId = Number(opts["receiver-id"]);

        await assertCallerIsParty(trpc, [senderId, receiverId]);
        const chat = await getAccessibleChat(trpc, chatId);

        return trpc.settlement.createSettlement.mutate({
          chatId,
          senderId,
          receiverId,
          amount: Number(opts.amount),
          currency: opts.currency ? String(opts.currency) : undefined,
          description: opts.description ? String(opts.description) : undefined,
          sendNotification: true,
          ...announcement(chat, senderId, receiverId),
        });
      });
    },
  },

  {
    name: "delete-settlement",
    description: "Delete a settlement by ID",
    agentGuidance: "Use this to undo a settlement.",
    examples: [
      "banana delete-settlement --settlement-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "settlement-id": {
        type: "string",
        description: "The settlement UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["settlement-id"]) {
        return error(
          "missing_option",
          "--settlement-id is required",
          "delete-settlement"
        );
      }
      return run("delete-settlement", async () => {
        return trpc.settlement.deleteSettlement.mutate({
          settlementId: String(opts["settlement-id"]),
        });
      });
    },
  },

  {
    name: "settle-all-debts",
    description:
      "Settle all debts between two users across multiple currencies",
    agentGuidance:
      "Use this when a user wants to clear all balances with someone else in one chat. With a user-level API key, the user has to be one of the two. Without --balances it shows what the sender owes the receiver and saves nothing: show that to the user, then run it again with --yes. With --balances it saves those amounts right away.",
    examples: [
      "banana settle-all-debts --sender-id 123 --receiver-id 456",
      "banana settle-all-debts --sender-id 123 --receiver-id 456 --yes",
      'banana settle-all-debts --sender-id 123 --receiver-id 456 --balances \'[{"currency":"USD","amount":15}]\'',
    ],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
      "sender-id": {
        type: "string",
        format: "id",
        description: "The user ID paying the debt",
        required: true,
      },
      "receiver-id": {
        type: "string",
        format: "id",
        description: "The user ID receiving the payment",
        required: true,
      },
      balances: {
        type: "string",
        description:
          'JSON array with the amount paid in each currency: \'[{"currency":"USD","amount":15}]\'. Leave out to settle everything that is owed',
        required: false,
      },
      yes: {
        type: "boolean",
        description:
          "Save the settlements when --balances is left out. Without it, only a preview is shown",
      },
      "creditor-name": {
        type: "string",
        description: "Not used any more. The name comes from the group",
        required: false,
      },
      "debtor-name": {
        type: "string",
        description: "Not used any more. The name comes from the group",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["sender-id"]) {
        return error(
          "missing_option",
          "--sender-id is required",
          "settle-all-debts"
        );
      }
      if (!opts["receiver-id"]) {
        return error(
          "missing_option",
          "--receiver-id is required",
          "settle-all-debts"
        );
      }
      let givenBalances: { currency: string; amount: number }[] | undefined;
      if (opts.balances !== undefined) {
        try {
          givenBalances = JSON.parse(String(opts.balances));
          if (!Array.isArray(givenBalances)) {
            throw new Error("not array");
          }
        } catch {
          return error(
            "invalid_option",
            "--balances must be valid JSON array",
            "settle-all-debts"
          );
        }
      }

      return run("settle-all-debts", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        const senderId = Number(opts["sender-id"]);
        const receiverId = Number(opts["receiver-id"]);

        await assertCallerIsParty(trpc, [senderId, receiverId]);
        const chat = await getAccessibleChat(trpc, chatId);

        const balances =
          givenBalances ??
          (await getDebtsBetween(trpc, chat, senderId, receiverId)).map(
            ({ currency, amount }) => ({ currency, amount })
          );
        if (balances.length === 0) {
          throw new Error(
            `User ${senderId} owes user ${receiverId} nothing in this chat.`
          );
        }
        if (!givenBalances && !opts.yes) {
          return {
            preview: true,
            message:
              "Nothing was saved. Re-run with --yes to settle these balances.",
            chatId,
            senderId,
            receiverId,
            balances,
          };
        }

        const result = await trpc.settlement.settleAllDebts.mutate({
          chatId,
          senderId,
          receiverId,
          balances,
          ...announcement(chat, senderId, receiverId),
        });
        return noteUnused(result, opts, ["creditor-name", "debtor-name"]);
      });
    },
  },
];
