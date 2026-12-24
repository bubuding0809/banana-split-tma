import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { Decimal } from "decimal.js";
import { z } from "zod";
import type { TrpcClient } from "../client.js";
import {
  ADDS,
  DELETES,
  MESSAGES_PEOPLE,
  OVERWRITES,
  READ_ONLY,
  readableMessage,
  textResult,
  toolHandler,
} from "./utils.js";
import {
  getAccessibleChat,
  resolveChatId,
  resolveCreatorId,
} from "../scope.js";
import {
  formatDate,
  money,
  nameLookup,
  newestPage,
  parseDate,
  timezoneOf,
} from "./format.js";
import * as input from "./schemas.js";
import { recurrenceInput, toRecurrence } from "./recurring.js";

const MAX_BULK_ROWS = 100;

const creatorId = z
  .number()
  .int()
  .optional()
  .describe(
    "Who recorded it. Leave out: it is the user. Only an API key that belongs to a group can name somebody."
  );

const newExpense = {
  payer_id: input.userId("Who paid"),
  creator_id: creatorId,
  description: input.description,
  amount: input.amount("The total amount that was paid."),
  currency: input
    .currency("Currency of the amount. Defaults to the group's base currency")
    .optional(),
  split_mode: input.splitMode,
  participant_ids: input.participantIds,
  custom_splits: input.customSplits.optional(),
  date: input
    .date("When it was paid. Defaults to now, cannot be in the future")
    .optional(),
  category: input.category("What kind of expense it is.").optional(),
};

const expenseChanges = {
  expense_id: input.expenseId,
  payer_id: input.userId("New payer").optional(),
  creator_id: creatorId,
  description: input.description.optional(),
  amount: input.amount("New total amount.").optional(),
  currency: input
    .currency("New currency. The amount is not converted")
    .optional(),
  split_mode: input.splitMode.optional(),
  participant_ids: input.participantIds.optional(),
  custom_splits: input.customSplits.optional(),
  date: input.date("New date, cannot be in the future").optional(),
  category: input.category("New category.").optional(),
};

type ExpenseDetails = NonNullable<
  Awaited<ReturnType<TrpcClient["expense"]["getExpenseDetails"]["query"]>>
>;

async function getExpense(
  trpc: TrpcClient,
  expenseId: string
): Promise<ExpenseDetails> {
  const expense = await trpc.expense.getExpenseDetails.query({ expenseId });
  if (!expense?.id) throw new Error(`Expense ${expenseId} not found.`);
  return expense;
}

/**
 * The split to send when the caller did not give one. The API stores what each
 * person owes, not the percentages they were made from, so those are worked
 * out again. Null means the old split cannot be carried over.
 */
function keepSplits(
  expense: ExpenseDetails,
  changes: { amount?: number; splitMode?: string; participantIds?: number[] }
): { userId: number; amount: number }[] | undefined | null {
  const splitMode = changes.splitMode ?? expense.splitMode;
  if (splitMode === "EQUAL") return undefined;

  const before = new Set(expense.participants.map((p) => p.id));
  const samePeople =
    !changes.participantIds ||
    (new Set(changes.participantIds).size === before.size &&
      changes.participantIds.every((id) => before.has(id)));
  const sameAmount =
    changes.amount === undefined || changes.amount === expense.amount;
  if (
    splitMode !== expense.splitMode ||
    !samePeople ||
    (splitMode === "EXACT" && !sameAmount)
  ) {
    return null;
  }

  return expense.shares.map((share) => ({
    userId: share.userId,
    amount:
      splitMode === "PERCENTAGE"
        ? new Decimal(share.amount)
            .dividedBy(expense.amount)
            .times(100)
            .toNumber()
        : share.amount,
  }));
}

export function registerExpenseTools(server: McpServer, trpc: TrpcClient) {
  /** Category names by ID. Missing names should not hide the expenses. */
  const categoryLabels = async (chatId: number) => {
    const labels = new Map<string, string>();
    try {
      const { items } = await trpc.category.listByChat.query({ chatId });
      for (const c of items) labels.set(c.id, `${c.emoji} ${c.title}`);
    } catch {
      // Fall back to the IDs.
    }
    return (id: string | null) => (id ? (labels.get(id) ?? id) : "No category");
  };

  server.registerTool(
    "banana_list_expenses",
    {
      title: "List Expenses",
      description:
        "List a group's expenses, newest first, with amount, payer, date, category and ID. " +
        "Use it to find an expense or see recent activity. For who owes what, use the balance and debt tools and do not add up expenses. " +
        "For how one expense was split, use banana_get_expense.",
      inputSchema: {
        chat_id: input.chatId,
        currency: input.currency("Only expenses in this currency").optional(),
        category: input.category("Only expenses in this category.").optional(),
        ...input.paging,
      },
      annotations: READ_ONLY,
    },
    toolHandler(
      "banana_list_expenses",
      async ({ chat_id, currency, category, limit, offset }) => {
        const chatId = await resolveChatId(trpc, chat_id);
        const [chat, all, label] = await Promise.all([
          getAccessibleChat(trpc, chatId),
          trpc.expense.getExpenseByChat.query({ chatId, currency }),
          categoryLabels(chatId),
        ]);
        const matching =
          category === undefined
            ? all
            : all.filter((e) => (e.categoryId ?? "none") === category);
        if (matching.length === 0) return "No expenses found.";

        const name = nameLookup(chat.members);
        const page = newestPage(matching, { limit, offset });
        return (
          `**Expenses (${page.heading}):**\n` +
          page.rows
            .map(
              (e) =>
                `- ${formatDate(e.date, timezoneOf(chat))} **${e.description}** ${money(e.amount, e.currency)}, ` +
                `paid by ${name(e.payerId)}, ${label(e.categoryId)}${e.recurringTemplateId ? ", recurring" : ""} [ID: ${e.id}]`
            )
            .join("\n")
        );
      }
    )
  );

  server.registerTool(
    "banana_get_expense",
    {
      title: "Get Expense Details",
      description:
        "Get everything about one expense, including what each person owes for it. " +
        "Use it before changing or deleting an expense.",
      inputSchema: { expense_id: input.expenseId },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_expense", async ({ expense_id }) => {
      const e = await getExpense(trpc, expense_id);
      const label = await categoryLabels(e.chatId);
      const name = nameLookup([...e.participants, e.payer, e.creator]);
      const shares = e.shares
        .map((s) => `  - ${name(s.userId)}: ${money(s.amount, e.currency)}`)
        .join("\n");
      return (
        `**${e.description}** [ID: ${e.id}]\n` +
        `Amount: ${money(e.amount, e.currency)}\n` +
        `Date: ${formatDate(e.date, timezoneOf(e.chat))}\n` +
        `Paid by: ${name(e.payerId)}\n` +
        `Created by: ${name(e.creatorId)}\n` +
        `Chat: ${e.chat.title} (ID: ${e.chatId})\n` +
        `Category: ${label(e.categoryId)}${e.categoryId ? ` [${e.categoryId}]` : ""}\n` +
        (e.recurringTemplateId
          ? `Recurring template: ${e.recurringTemplateId}\n`
          : "") +
        `Split Mode: ${e.splitMode}\n` +
        `Shares:\n${shares || "  None"}`
      );
    })
  );

  server.registerTool(
    "banana_get_net_share",
    {
      title: "Get Balance Between Two People",
      description:
        "Get what one person owes another in one group and one currency, counting expenses, settlements and transfers. " +
        "Use it to check a debt before recording a settlement.",
      inputSchema: {
        main_user_id: input.userId("The first person"),
        target_user_id: input.userId("The second person"),
        chat_id: input.chatId,
        currency: input.currency("The currency to check"),
      },
      annotations: READ_ONLY,
    },
    toolHandler(
      "banana_get_net_share",
      async ({ main_user_id, target_user_id, chat_id, currency }) => {
        const chatId = await resolveChatId(trpc, chat_id);
        const [chat, net] = await Promise.all([
          getAccessibleChat(trpc, chatId),
          trpc.expenseShare.getNetShare.query({
            mainUserId: main_user_id,
            targetUserId: target_user_id,
            chatId,
            currency,
          }),
        ]);
        const name = nameLookup(chat.members);
        const [debtor, creditor] =
          net > 0
            ? [target_user_id, main_user_id]
            : [main_user_id, target_user_id];
        return net === 0
          ? `${name(main_user_id)} and ${name(target_user_id)} are settled up in ${currency}.`
          : `${name(debtor)} owes ${name(creditor)} ${money(Math.abs(net), currency)}.`;
      }
    )
  );

  server.registerTool(
    "banana_get_totals",
    {
      title: "Get Total Borrowed and Lent",
      description:
        "Get everything one person ever borrowed and lent in a group, ignoring settlements. " +
        "This is not what they owe now: use banana_get_chat_debts or banana_list_my_balances for that. " +
        "Different currencies are added up as if they were the same, so it only makes sense for a group with one currency.",
      inputSchema: {
        user_id: input.userId("Whose totals to get"),
        chat_id: input.chatId,
      },
      annotations: READ_ONLY,
    },
    toolHandler("banana_get_totals", async ({ user_id, chat_id }) => {
      const chatId = await resolveChatId(trpc, chat_id);
      const [borrowed, lent] = await Promise.all([
        trpc.expenseShare.getTotalBorrowed.query({ userId: user_id, chatId }),
        trpc.expenseShare.getTotalLent.query({ userId: user_id, chatId }),
      ]);
      return (
        `**User ${user_id} Totals in Chat ${chatId}** (all currencies added together, settlements ignored):\n` +
        `Total Borrowed: ${borrowed}\n` +
        `Total Lent: ${lent}`
      );
    })
  );

  server.registerTool(
    "banana_create_expense",
    {
      title: "Create Expense",
      description:
        "Record something one person paid for a group and split it between people. " +
        "Use it for 'I paid 50 for dinner with Alice and Bob'. Get the user IDs from banana_get_chat first. " +
        "Add recurrence to also repeat it, e.g. rent every month. The bot announces it in the Telegram group unless the group turned that off. " +
        "To record paying someone back, use banana_create_settlement. For many expenses at once, use banana_bulk_import_expenses.",
      inputSchema: {
        chat_id: input.chatId,
        ...newExpense,
        recurrence: recurrenceInput.optional(),
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_create_expense", async (args) => {
      const chatId = await resolveChatId(trpc, args.chat_id);
      const [chat, creator] = await Promise.all([
        getAccessibleChat(trpc, chatId),
        resolveCreatorId(trpc, args.creator_id),
      ]);
      const timezone = timezoneOf(chat);
      const expense = {
        chatId,
        creatorId: creator ?? args.payer_id,
        payerId: args.payer_id,
        description: args.description,
        amount: args.amount,
        // Always sent, because a recurring expense without one is stored as
        // SGD whatever the group uses.
        currency: args.currency ?? chat.baseCurrency,
        date: args.date ? parseDate(args.date, timezone) : undefined,
        splitMode: args.split_mode,
        participantIds: args.participant_ids,
        customSplits: args.custom_splits,
        categoryId: input.toCategoryId(args.category),
        sendNotification: true,
      };
      const summary = `'${args.description}' for ${money(expense.amount, expense.currency)}`;

      if (args.recurrence) {
        const created = await trpc.expense.createExpenseWithRecurrence.mutate({
          expense,
          recurrence: toRecurrence(args.recurrence, timezone, expense.date),
        });
        return `Created recurring expense ${summary} in '${chat.title}'.\nExpense ID: ${created.expenseId}\nTemplate ID: ${created.templateId}`;
      }
      const created = await trpc.expense.createExpense.mutate(expense);
      return `Created expense ${summary} in '${chat.title}'.\nExpense ID: ${created.id}`;
    })
  );

  server.registerTool(
    "banana_update_expense",
    {
      title: "Update Expense",
      description:
        "Change an existing expense, e.g. fix the amount, date, payer, category or split. Fields you leave out stay as they are. " +
        "The old values are lost and balances change right away. The bot updates its message in the Telegram group and may announce the edit. " +
        "For several expenses, use banana_bulk_update_expenses.",
      inputSchema: expenseChanges,
      annotations: { ...OVERWRITES, ...MESSAGES_PEOPLE },
    },
    toolHandler("banana_update_expense", async (args) => {
      const { expense_id, creator_id, ...changes } = args;
      if (Object.values(changes).every((value) => value === undefined)) {
        throw new Error("Give at least one field to change.");
      }
      const existing = await getExpense(trpc, expense_id);
      const splitMode = args.split_mode ?? existing.splitMode;
      if (args.custom_splits && splitMode === "EQUAL") {
        throw new Error(
          "custom_splits need a split_mode of EXACT, PERCENTAGE or SHARES."
        );
      }
      const creator = await resolveCreatorId(trpc, creator_id);
      const customSplits =
        args.custom_splits ??
        keepSplits(existing, {
          amount: args.amount,
          splitMode: args.split_mode,
          participantIds: args.participant_ids,
        });
      if (customSplits === null) {
        throw new Error(
          `This change needs a new split. Give custom_splits for all participants, or set split_mode to EQUAL.`
        );
      }

      const updated = await trpc.expense.updateExpense.mutate({
        expenseId: expense_id,
        chatId: existing.chatId,
        // As in the app: the bot names this person as the one who edited it.
        creatorId: creator ?? existing.creatorId,
        payerId: args.payer_id ?? existing.payerId,
        description: args.description ?? existing.description,
        amount: args.amount ?? existing.amount,
        date: args.date
          ? parseDate(args.date, timezoneOf(existing.chat))
          : existing.date,
        currency: args.currency ?? existing.currency,
        splitMode,
        participantIds:
          args.participant_ids ?? existing.participants.map((p) => p.id),
        customSplits,
        categoryId:
          args.category === undefined
            ? existing.categoryId
            : input.toCategoryId(args.category),
        sendNotification: true,
      });
      return `Updated expense '${updated.description}', now ${money(updated.amount, updated.currency)}.\nExpense ID: ${updated.id}`;
    })
  );

  server.registerTool(
    "banana_delete_expense",
    {
      title: "Delete Expense",
      description:
        "Permanently delete an expense and its split, and remove the bot's message about it. This cannot be undone and changes everyone's balances. " +
        "Confirm the exact expense with the user first. To fix a mistake, use banana_update_expense instead.",
      inputSchema: { expense_id: input.expenseId },
      annotations: DELETES,
    },
    toolHandler("banana_delete_expense", async ({ expense_id }) => {
      const result = await trpc.expense.deleteExpense.mutate({
        expenseId: expense_id,
      });
      return `${result.message}. Expense ID: ${expense_id}`;
    })
  );

  const notify = z
    .boolean()
    .default(false)
    .describe(
      "Post one summary message in the Telegram group afterwards. Off by default."
    );

  server.registerTool(
    "banana_bulk_import_expenses",
    {
      title: "Import Many Expenses",
      description:
        `Record up to ${MAX_BULK_ROWS} expenses in one group at once, e.g. from a spreadsheet, statement or list of receipts. ` +
        "Each row works like banana_create_expense, without recurrence. Rows are saved one by one, so some can fail while others are saved: only send the failed ones again. " +
        "Show the user the list before importing.",
      inputSchema: {
        chat_id: input.chatId,
        expenses: z
          .array(z.object(newExpense))
          .min(1)
          .max(MAX_BULK_ROWS)
          .describe("The expenses to record."),
        notify,
      },
      annotations: { ...ADDS, ...MESSAGES_PEOPLE },
    },
    toolHandler(
      "banana_bulk_import_expenses",
      async ({ chat_id, expenses, notify }) => {
        const chatId = await resolveChatId(trpc, chat_id);
        const chat = await getAccessibleChat(trpc, chatId);
        const rows = await Promise.all(
          expenses.map(async (row) => ({
            payerId: row.payer_id,
            creatorId: await resolveCreatorId(trpc, row.creator_id),
            description: row.description,
            amount: row.amount,
            currency: row.currency,
            splitMode: row.split_mode,
            participantIds: row.participant_ids,
            customSplits: row.custom_splits,
            date: row.date ? parseDate(row.date, timezoneOf(chat)) : undefined,
            categoryId: input.toCategoryId(row.category),
          }))
        );
        const result = await trpc.expense.createExpensesBulk.mutate({
          chatId,
          expenses: rows,
        });

        let summary = "";
        if (notify && result.succeeded > 0) {
          const items = result.results.flatMap((r) => {
            if (r.status !== "success") return [];
            const row = rows[r.index];
            return [
              {
                description: r.expense.description,
                amount: r.expense.amount,
                currency: r.expense.currency,
                categoryId: r.expense.categoryId,
                payerId: row?.payerId,
                splitMode: row?.splitMode,
                participantCount: row?.participantIds.length,
              },
            ];
          });
          // The expenses are saved by now, so this must not look like failure.
          const { sent } = await trpc.expense.sendBatchExpenseSummary
            .mutate({ chatId, kind: "created", items })
            .catch(() => ({ sent: false }));
          summary = sent
            ? "\nSummary posted in the group."
            : "\nNo summary was posted in the group.";
        }

        const lines = result.results.map((r) =>
          r.status === "success"
            ? `- Row ${r.index}: saved '${r.description}' ${money(r.expense.amount, r.expense.currency)} [ID: ${r.expense.id}]`
            : `- Row ${r.index}: FAILED '${r.description}': ${readableMessage(r.error)}`
        );
        return textResult(
          `Imported ${result.succeeded} of ${result.total} expenses into '${chat.title}', ${result.failed} failed.\n${lines.join("\n")}${summary}`,
          result.succeeded === 0
        );
      }
    )
  );

  server.registerTool(
    "banana_bulk_update_expenses",
    {
      title: "Update Many Expenses",
      description:
        `Change up to ${MAX_BULK_ROWS} expenses in one group at once, e.g. to set categories. Each row needs expense_id and only the fields to change. ` +
        "The old values are lost. Rows are saved one by one, so some can fail while others are saved. " +
        "A row that changes only the date, the currency or custom_splits is not saved here: use banana_update_expense for those.",
      inputSchema: {
        chat_id: input.chatId,
        expenses: z
          .array(z.object(expenseChanges))
          .min(1)
          .max(MAX_BULK_ROWS)
          .describe("The changes, one row for each expense."),
        notify,
      },
      annotations: { ...OVERWRITES, ...MESSAGES_PEOPLE },
    },
    toolHandler(
      "banana_bulk_update_expenses",
      async ({ chat_id, expenses, notify }) => {
        if (new Set(expenses.map((e) => e.expense_id)).size < expenses.length) {
          throw new Error("Each expense can only be in the list once.");
        }
        const chatId = await resolveChatId(trpc, chat_id);
        const chat = await getAccessibleChat(trpc, chatId);
        const rows = await Promise.all(
          expenses.map(async (row) => {
            // Only checked. The API keeps the old author unless told otherwise.
            await resolveCreatorId(trpc, row.creator_id);
            return {
              expenseId: row.expense_id,
              payerId: row.payer_id,
              creatorId: row.creator_id,
              description: row.description,
              amount: row.amount,
              currency: row.currency,
              splitMode: row.split_mode,
              participantIds: row.participant_ids,
              customSplits: row.custom_splits,
              date: row.date
                ? parseDate(row.date, timezoneOf(chat))
                : undefined,
              categoryId: input.toCategoryId(row.category),
            };
          })
        );
        const result = await trpc.expense.updateExpensesBulk.mutate({
          chatId,
          expenses: rows,
          sendNotification: notify,
        });

        let dropped = 0;
        const lines = result.results.map((r) => {
          if (r.status === "error") {
            return `- Row ${r.index}: FAILED [ID: ${r.expenseId}]: ${readableMessage(r.error)}`;
          }
          const row = rows[r.index];
          const { expense } = r;
          // The API ignores these fields when nothing else in the row changes,
          // and reports the row as unchanged.
          const ignored =
            r.status === "noop" &&
            (row?.customSplits !== undefined ||
              (row?.currency !== undefined &&
                row.currency !== expense.currency) ||
              (row?.date !== undefined &&
                row.date.getTime() !== expense.date.getTime()));
          if (ignored) {
            dropped += 1;
            return `- Row ${r.index}: NOT SAVED '${expense.description}' [ID: ${r.expenseId}]: use banana_update_expense for this change`;
          }
          return `- Row ${r.index}: ${r.status === "noop" ? "already up to date" : "updated"} '${expense.description}' ${money(expense.amount, expense.currency)} [ID: ${r.expenseId}]`;
        });
        const failed = result.failed + dropped;
        const hint =
          result.failed > 0
            ? "\nTry banana_update_expense for the rows that failed."
            : "";
        const summary = notify
          ? `\n${result.summary?.sent ? "Summary posted in the group." : "No summary was posted in the group."}`
          : "";
        return textResult(
          `Updated ${result.succeeded} of ${result.total} expenses in '${chat.title}', ${result.noop - dropped} already up to date, ${failed} not saved.\n${lines.join("\n")}${hint}${summary}`,
          failed === result.total
        );
      }
    )
  );
}
