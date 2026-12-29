import { useMemo } from "react";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";

export const {
  set: setPendingExpense,
  confirm: confirmPendingExpense,
  usePending,
} = createPendingChanges<ExpenseTransaction>();

/** The list with one expense added, replaced, or taken out. */
export const withExpense = (
  expenses: ExpenseTransaction[],
  id: string,
  row: ExpenseTransaction | null
) => {
  if (!row) return expenses.filter((expense) => expense.id !== id);
  return expenses.some((expense) => expense.id === id)
    ? expenses.map((expense) => (expense.id === id ? row : expense))
    : [row, ...expenses];
};

/** All expenses of a chat, with the changes that are still being saved. */
export const useChatExpenses = (
  chatId: number,
  options?: { enabled?: boolean }
) => {
  const { data, isLoading } = trpc.expense.getAllExpensesByChat.useQuery(
    { chatId },
    options
  );
  const changes = usePending();
  const expenses = useMemo(() => {
    let all = data as ExpenseTransaction[] | undefined;
    if (!all) return undefined;
    for (const [id, change] of changes)
      if (change.chatId === chatId) all = withExpense(all, id, change.row);
    return all;
  }, [data, changes, chatId]);
  return { expenses, isLoading };
};
