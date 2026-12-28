import { useMemo, useSyncExternalStore } from "react";
import { closingBehavior } from "@telegram-apps/sdk-react";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { trpc } from "@/utils/trpc";

/**
 * Expenses that show a change the server has not confirmed yet. They lie over
 * the list instead of in the query cache, because the list refreshes when its
 * page opens, and an answer from before the save would take the change away.
 */
interface PendingChange {
  chatId: number;
  /** Null hides the expense. */
  row: ExpenseTransaction | null;
}

let pending: ReadonlyMap<string, PendingChange> = new Map();
const listeners = new Set<() => void>();

export const setPendingExpense = (
  id: string,
  change: PendingChange | undefined
) => {
  const next = new Map(pending);
  if (change) next.set(id, change);
  else next.delete(id);
  pending = next;

  // Closing the app can stop a save that is on its way, so Telegram asks first.
  if (next.size > 0) {
    if (!closingBehavior.isMounted()) closingBehavior.mount.ifAvailable();
    closingBehavior.enableConfirmation.ifAvailable();
  } else closingBehavior.disableConfirmation.ifAvailable();

  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const usePending = () => useSyncExternalStore(subscribe, () => pending);

export const useIsExpenseSaving = (id: string) => usePending().has(id);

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
