import { Tool } from "@raycast/api";
import { DATE_FORMAT, groupTimezone, isDate, readDate } from "../lib/tools/dates";
import { resolveCreatorId } from "../lib/tools/caller";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { resolveChatId } from "../lib/tools/scope";
import { applyExpensePartialUpdate, type ExpenseSplitMode, type ExpenseUpdatePatch } from "../lib/tools/expense-update";
import { parseCommaSeparatedNumbers, parseJsonArray, parsePositiveNumber, requireField } from "../lib/tools/parse";

type Input = {
  /** Expense UUID */
  expenseId: string;
  /** Numeric chat ID (optional if API key is chat-scoped) */
  chatId?: string;
  payerId?: string;
  /** User ID making the change. Leave out: it is the user */
  creatorId?: string;
  description?: string;
  amount?: string;
  currency?: string;
  splitMode?: string;
  /** Comma-separated participant user IDs */
  participantIds?: string;
  customSplits?: string;
  /** A day in the group's timezone (2026-03-04), or an ISO 8601 time */
  date?: string;
  /** Category id, or "none" to clear */
  category?: string;
};

export const confirmation: Tool.Confirmation<Input> = async (input) => ({
  message: `Update expense ${input.expenseId}? May notify group members.`,
  info: input.amount
    ? [{ name: "New amount", value: String(input.amount) }]
    : [{ name: "Expense", value: input.expenseId }],
});

/** Update an existing expense (partial patch). */
export default async function tool(input: Input) {
  return withToolErrors("update-expense", input, async () => {
    const patch: ExpenseUpdatePatch = {
      expenseId: requireField(input.expenseId, "expenseId"),
    };

    if (input.payerId !== undefined) {
      patch.payerId = parsePositiveNumber(input.payerId, "payerId");
    }
    if (input.amount !== undefined) {
      patch.amount = parsePositiveNumber(input.amount, "amount");
    }
    if (input.creatorId !== undefined) {
      patch.creatorId = parsePositiveNumber(input.creatorId, "creatorId");
    }
    if (input.description !== undefined) patch.description = input.description;
    if (input.currency !== undefined) patch.currency = input.currency;
    if (input.splitMode !== undefined) {
      patch.splitMode = input.splitMode as ExpenseSplitMode;
    }
    if (input.participantIds !== undefined) {
      patch.participantIds = parseCommaSeparatedNumbers(input.participantIds, "participantIds");
    }
    if (input.customSplits !== undefined) {
      patch.customSplits = parseJsonArray<{ userId: number; amount: number }>(input.customSplits, "customSplits");
    }
    if (input.date !== undefined) {
      if (!isDate(input.date)) throw new Error(`date must be ${DATE_FORMAT}`);
    }
    if (input.category !== undefined) {
      patch.categoryId = input.category === "none" ? null : input.category;
    }

    if (!Object.keys(patch).some((key) => key !== "expenseId" && key !== "creatorId") && !input.date) {
      throw new Error("At least one field to update is required");
    }

    return runTool("update-expense", input, async (trpc) => {
      patch.creatorId = await resolveCreatorId(trpc, patch.creatorId);
      const chatId = await resolveChatId(trpc, input.chatId);
      if (input.date) patch.date = await readDate(input.date, groupTimezone(trpc, chatId));
      return applyExpensePartialUpdate(patch, trpc, chatId);
    });
  });
}
