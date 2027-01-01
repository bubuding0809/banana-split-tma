import type { ExpenseTransaction } from "@/types/transaction.types";
import { trpc } from "@/utils/trpc";
import { createPendingChanges } from "../Saving/pendingChanges";

export const {
  set: setPendingExpense,
  confirm: confirmPendingExpense,
  useWithPending,
} = createPendingChanges<ExpenseTransaction>();

/** All expenses of a chat, with the changes that are still being saved. */
export const useChatExpenses = (
  chatId: number,
  options?: { enabled?: boolean }
) => {
  const { data, isLoading } = trpc.expense.getAllExpensesByChat.useQuery(
    { chatId },
    options
  );
  const expenses = useWithPending(
    chatId,
    data as ExpenseTransaction[] | undefined
  );
  return { expenses, isLoading };
};
