import type { Command } from "./types.js";
import { resolveChatId } from "../scope.js";
import { assertCallerIsParty } from "../caller.js";
import { run, error } from "../output.js";

export const transferCommands: Command[] = [
  {
    name: "list-transfers",
    description: "List native cross-group debt transfers touching a chat",
    agentGuidance:
      "Use this to see transfers in or out of a chat, and to find a transfer's id before deleting it. Each row has a `direction` ('out' when this chat is the source, 'in' when it is the target) and the counterpart group's title.",
    examples: ["banana list-transfers --chat-id 123456789"],
    options: {
      "chat-id": {
        type: "string",
        format: "id",
        description: "The numeric chat ID (optional if API key is chat-scoped)",
        required: false,
      },
    },
    execute: (opts, trpc) =>
      run("list-transfers", async () => {
        const chatId = await resolveChatId(
          trpc,
          opts["chat-id"] as string | undefined
        );
        return trpc.debtTransfer.getAllByChat.query({ chatId });
      }),
  },

  {
    name: "delete-transfer",
    description: "Delete a debt transfer by ID (reverses it in both groups)",
    agentGuidance:
      "Use this to undo a transfer. Removing the row reverses its effect: the source-chat debt comes back and the target-chat debt is removed. Use list-transfers first to find the id.",
    examples: [
      "banana delete-transfer --transfer-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "transfer-id": {
        type: "string",
        description: "The transfer UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["transfer-id"]) {
        return error(
          "missing_option",
          "--transfer-id is required",
          "delete-transfer"
        );
      }
      return run("delete-transfer", async () =>
        trpc.debtTransfer.deleteTransfer.mutate({
          transferId: String(opts["transfer-id"]),
        })
      );
    },
  },

  {
    name: "create-transfer",
    description:
      "Move an outstanding debt from one chat to another without logging consumption spending in either group",
    agentGuidance:
      "Use this to relocate a balance across groups (e.g. shift what Sean owes Ruoqian from one trip ledger to another) without polluting either user's spending metrics. The debtor must already owe the creditor at least the amount in the source chat. Requires a user-level API key: the user has to be the debtor or the creditor, and both chats are membership-checked.",
    examples: [
      "banana create-transfer --from-chat-id 100 --to-chat-id 200 --debtor-id 2 --creditor-id 3 --amount 71.79 --currency SGD",
    ],
    options: {
      "from-chat-id": {
        aliases: ["from-chat"],
        type: "string",
        format: "id",
        description: "Source chat ID — the chat where the debt is removed",
        required: true,
      },
      "to-chat-id": {
        aliases: ["to-chat"],
        type: "string",
        format: "id",
        description: "Target chat ID — the chat where the debt is added",
        required: true,
      },
      "debtor-id": {
        aliases: ["debtor"],
        type: "string",
        format: "id",
        description: "User ID of the person who owes the money",
        required: true,
      },
      "creditor-id": {
        aliases: ["creditor"],
        type: "string",
        format: "id",
        description: "User ID of the person who is owed the money",
        required: true,
      },
      amount: {
        type: "string",
        format: "amount",
        description: "The amount of debt to transfer",
        required: true,
      },
      currency: {
        type: "string",
        format: "currency",
        description:
          "3-letter currency code. Always pass it: the default may not be the currency of the debt",
        required: false,
      },
      description: {
        type: "string",
        description: "Optional note about the transfer",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["from-chat-id"]) {
        return error(
          "missing_option",
          "--from-chat-id is required",
          "create-transfer"
        );
      }
      if (!opts["to-chat-id"]) {
        return error(
          "missing_option",
          "--to-chat-id is required",
          "create-transfer"
        );
      }
      if (!opts["debtor-id"]) {
        return error(
          "missing_option",
          "--debtor-id is required",
          "create-transfer"
        );
      }
      if (!opts["creditor-id"]) {
        return error(
          "missing_option",
          "--creditor-id is required",
          "create-transfer"
        );
      }
      if (!opts.amount) {
        return error(
          "missing_option",
          "--amount is required",
          "create-transfer"
        );
      }

      return run("create-transfer", async () => {
        const debtorId = Number(opts["debtor-id"]);
        const creditorId = Number(opts["creditor-id"]);
        await assertCallerIsParty(trpc, [debtorId, creditorId]);
        return trpc.debtTransfer.createTransfer.mutate({
          sourceChatId: Number(opts["from-chat-id"]),
          targetChatId: Number(opts["to-chat-id"]),
          debtorId,
          creditorId,
          amount: Number(opts.amount),
          currency: opts.currency ? String(opts.currency) : undefined,
          description: opts.description ? String(opts.description) : undefined,
        });
      });
    },
  },

  {
    name: "get-combine-plan",
    description:
      "Suggest how to bring your debts with each person together in one group you use. Changes nothing",
    agentGuidance:
      "Use this when someone has debts with the same person in several groups. `parts` has the debts per person and currency, `before` and `after` (`net` > 0 is owed to the caller, < 0 is owed by the caller). Show those to the user in words and get an explicit go-ahead, then pass `planId` to combine-debts. `planId` is null when there is nothing to combine. `lastCombine` is the caller's latest combine of the last day, with the `batchId` for undo-combine-debts. Requires a user-level API key.",
    examples: [
      "banana get-combine-plan",
      "banana get-combine-plan --user-id 123",
    ],
    options: {
      "user-id": {
        aliases: ["user"],
        type: "string",
        format: "id",
        description: "Only debts with this user ID (defaults to everyone)",
        required: false,
      },
    },
    execute: (opts, trpc) => {
      const user =
        opts["user-id"] === undefined ? undefined : Number(opts["user-id"]);
      if (user !== undefined && !Number.isSafeInteger(user)) {
        return error(
          "invalid_option",
          "--user-id must be a numeric Telegram user id",
          "get-combine-plan"
        );
      }
      return run("get-combine-plan", async () => {
        const [plan, lastCombine] = await Promise.all([
          trpc.debtTransfer.getCombinePlan.query({ counterpartyUserId: user }),
          trpc.debtTransfer.getCombined.query({}),
        ]);
        return { ...plan, lastCombine };
      });
    },
  },

  {
    name: "combine-debts",
    description: "Combine debts exactly as a plan from get-combine-plan says",
    agentGuidance:
      "Never run this before the user has seen the plan and agreed to it. It moves all debts of the plan at once or none, and the bot posts one message in each group involved unless that group turned those off. If the balances changed since the plan was made it fails and changes nothing: get a new plan and show that one. Keep `batchId` from the result, to undo it.",
    examples: ["banana combine-debts --plan-id all-0123456789abcdef"],
    options: {
      "plan-id": {
        type: "string",
        description: "The planId from get-combine-plan that the user agreed to",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["plan-id"]) {
        return error(
          "missing_option",
          "--plan-id is required. Get it from get-combine-plan",
          "combine-debts"
        );
      }
      return run("combine-debts", async () =>
        trpc.debtTransfer.combineDebts.mutate({
          planId: String(opts["plan-id"]),
        })
      );
    },
  },

  {
    name: "undo-combine-debts",
    description: "Undo all transfers of one combine-debts at once",
    agentGuidance:
      "Only the person who combined can undo it. It fails and changes nothing if the balances of those debts changed since. The batch ID is in the result of combine-debts, in `lastCombine` of get-combine-plan, and as `batchId` in list-transfers. The bot's messages in the groups are changed to say it was undone.",
    examples: [
      "banana undo-combine-debts --batch-id 123e4567-e89b-12d3-a456-426614174000",
    ],
    options: {
      "batch-id": {
        type: "string",
        description: "The batch UUID",
        required: true,
      },
    },
    execute: (opts, trpc) => {
      if (!opts["batch-id"]) {
        return error(
          "missing_option",
          "--batch-id is required",
          "undo-combine-debts"
        );
      }
      return run("undo-combine-debts", async () =>
        trpc.debtTransfer.undoCombine.mutate({
          batchId: String(opts["batch-id"]),
        })
      );
    },
  },
];
