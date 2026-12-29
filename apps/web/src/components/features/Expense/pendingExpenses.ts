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

/** What the row of an expense says about its save. */
export type SaveState = "saving" | "saved";

/** Long enough to see that it was saving, also when the server is quick. */
export const MIN_SAVING_MS = 700;
/** As long as `animate-settle` in index.css, and a moment to see the tick. */
export const SAVED_MS = 1800;

let states: ReadonlyMap<string, SaveState> = new Map();
const startedAt = new Map<string, number>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

const setState = (id: string, state: SaveState | undefined) => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const next = new Map(states);
  if (state) next.set(id, state);
  else next.delete(id);
  states = next;
  listeners.forEach((listener) => listener());
};
const setStateLater = (
  id: string,
  state: SaveState | undefined,
  ms: number,
  then?: () => void
) =>
  timers.set(
    id,
    setTimeout(() => {
      setState(id, state);
      then?.();
    }, ms)
  );

export const setPendingExpense = (
  id: string,
  change: PendingChange | undefined
) => {
  const next = new Map(pending);
  if (change) next.set(id, change);
  else next.delete(id);
  pending = next;
  if (change) startedAt.set(id, Date.now());
  setState(id, change && "saving");

  // Closing the app can stop a save that is on its way, so Telegram asks first.
  if (next.size > 0) {
    if (!closingBehavior.isMounted()) closingBehavior.mount.ifAvailable();
    closingBehavior.enableConfirmation.ifAvailable();
  } else closingBehavior.disableConfirmation.ifAvailable();
};

/** The server has it: the row stops being a guess, and says so for a moment. */
export const confirmPendingExpense = (id: string) => {
  const spent = Date.now() - (startedAt.get(id) ?? 0);
  startedAt.delete(id);
  setPendingExpense(id, undefined);
  setState(id, "saving");
  setStateLater(id, "saved", Math.max(0, MIN_SAVING_MS - spent), () =>
    setStateLater(id, undefined, SAVED_MS)
  );
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const usePending = () => useSyncExternalStore(subscribe, () => pending);

export const useIsExpenseSaving = (id: string) => usePending().has(id);

export const useExpenseSaveState = (id: string) =>
  useSyncExternalStore(subscribe, () => states.get(id));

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
