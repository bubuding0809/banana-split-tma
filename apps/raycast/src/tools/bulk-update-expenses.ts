import { Tool } from "@raycast/api";
import { creatorFor, getCallerId } from "../lib/tools/caller";
import { groupTimezone, readRowDates } from "../lib/tools/dates";
import { runTool, withToolErrors } from "../lib/tools/run-tool";
import { resolveChatId } from "../lib/tools/scope";
import { UPDATE_ROW_FIELDS, normalizeBulkRows } from "../lib/tools/bulk-rows";
import { describeBoolean, parseBoolean, parseJsonArray, requireField } from "../lib/tools/parse";
import type { ExpenseSplitMode } from "../lib/tools/expense-update";

type UpdateRow = {
  expenseId: string;
  payerId?: number;
  creatorId?: number;
  description?: string;
  amount?: number;
  currency?: string;
  splitMode?: ExpenseSplitMode;
  participantIds?: number[];
  customSplits?: { userId: number; amount: number }[];
  date?: string;
  categoryId?: string | null;
};

type Input = {
  /**
   * JSON array of partial updates. Each needs expenseId, plus only the fields to change: payerId, creatorId,
   * description, amount, currency, splitMode, participantIds, customSplits, date, category or categoryId
   */
  json: string;
  chatId?: string;
  /** Send condensed Telegram summary after batch (true/false) */
  notify?: string;
};

export const confirmation: Tool.Confirmation<Input> = async (input) => {
  let count = "?";
  try {
    const rows = JSON.parse(input.json) as unknown[];
    if (Array.isArray(rows)) count = String(rows.length);
  } catch {
    // ignore
  }
  return {
    message: `Update ${count} expense(s)? Per-row notifications suppressed unless notify is true.`,
    info: [{ name: "Notify summary", value: describeBoolean(input.notify) }],
  };
};

/** Bulk update expenses from a JSON array. */
export default async function tool(input: Input) {
  return withToolErrors("bulk-update-expenses", input, async () => {
    const rows = normalizeBulkRows<UpdateRow>(
      parseJsonArray<unknown>(requireField(input.json, "json"), "json"),
      UPDATE_ROW_FIELDS,
    );
    const notify = input.notify !== undefined && parseBoolean(input.notify, "notify");

    return runTool("bulk-update-expenses", input, async (trpc) => {
      const chatId = await resolveChatId(trpc, input.chatId);

      // Only checked. The API keeps the old author unless told otherwise.
      if (rows.some((row) => row.creatorId !== undefined)) {
        const callerId = await getCallerId(trpc);
        for (const row of rows) creatorFor(callerId, row.creatorId);
      }
      const dates = await readRowDates(rows, groupTimezone(trpc, chatId));
      const expenses = rows.map((row, i) => {
        if (!row?.expenseId) throw new Error(`row ${i}: missing expenseId`);
        const out: Record<string, unknown> = { expenseId: row.expenseId };
        if (row.payerId !== undefined) out.payerId = row.payerId;
        if (row.creatorId !== undefined) out.creatorId = row.creatorId;
        if (row.description !== undefined) out.description = row.description;
        if (row.amount !== undefined) out.amount = row.amount;
        if (row.currency !== undefined) out.currency = row.currency;
        if (row.splitMode !== undefined) out.splitMode = row.splitMode;
        if (row.participantIds !== undefined) out.participantIds = row.participantIds;
        if (row.customSplits !== undefined) out.customSplits = row.customSplits;
        if (dates[i] !== undefined) out.date = dates[i];
        if (row.categoryId !== undefined) out.categoryId = row.categoryId;
        return out;
      });

      return trpc.expense.updateExpensesBulk.mutate({
        chatId,
        expenses: expenses as Parameters<typeof trpc.expense.updateExpensesBulk.mutate>[0]["expenses"],
        sendNotification: notify,
      });
    });
  });
}
