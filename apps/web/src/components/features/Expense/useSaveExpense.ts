import { useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { saveFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { useInvalidateChatBalances } from "../Chat/TransactionDetailsParts";
import { setRowMoment, tossRow } from "../Moments/rowMoment";
import { withRow } from "../Saving/pendingChanges";
import { inTime, isAlreadySaved, saveOptions } from "../Saving/saveInTime";
import { useSayFailed } from "../Saving/useSayFailed";
import { confirmPendingExpense, setPendingExpense } from "./pendingExpenses";
import { splitShares } from "./splitShares";
import type { toExpenseInput } from "./toExpenseInput";

type ExpenseInput = ReturnType<typeof toExpenseInput> & { threadId?: number };

/** Each one to try again has its own, next to a new one being typed. */
export const addExpenseDraftKey = (chatId: number, retry?: string) =>
  ["add-expense", chatId, retry].filter(Boolean).join(":");
export const editExpenseDraftKey = (id: string) => `edit-expense:${id}`;

const toRow = (
  id: string,
  input: ExpenseInput,
  before?: ExpenseTransaction
): ExpenseTransaction => {
  const now = new Date();
  return {
    recurringTemplateId: null,
    recurringTemplate: null,
    createdAt: now,
    type: "expense",
    ...before,
    id,
    chatId: input.chatId,
    creatorId: input.creatorId,
    payerId: input.payerId,
    description: input.description,
    amount: input.amount,
    currency: input.currency,
    date: input.date,
    splitMode: input.splitMode,
    categoryId: input.categoryId,
    updatedAt: now,
    shares: splitShares(input).map((share) => ({
      ...share,
      expenseId: id,
      createdAt: now,
      updatedAt: now,
    })),
  };
};

/**
 * Saves expenses in the background. The list shows a change right away, and
 * takes it back when saving fails. Balances wait for the server. Keeps working
 * after its page is gone.
 */
export const useSaveExpense = (chatId: number) => {
  const utils = trpc.useUtils();
  const { getAllExpensesByChat, getExpenseByChat, getExpenseDetails } =
    utils.expense;
  const invalidateBalances = useInvalidateChatBalances(chatId);
  const navigate = useNavigate();
  const { show } = useSnackbar();
  const sayFailed = useSayFailed();
  const createExpense = trpc.expense.createExpense.useMutation(saveOptions);
  const updateExpense = trpc.expense.updateExpense.useMutation(saveOptions);
  const deleteExpense = trpc.expense.deleteExpense.useMutation(saveOptions);

  /** Moves a change from on top of the list into it. */
  const keep = async (id: string, row: ExpenseTransaction | null) => {
    // An answer already on its way would put the old list back.
    await getAllExpensesByChat.cancel({ chatId });
    getAllExpensesByChat.setData(
      { chatId },
      (all: ExpenseTransaction[] | undefined) => all && withRow(all, id, row)
    );
    if (row) confirmPendingExpense(id);
    else setPendingExpense(id, undefined);
    void getAllExpensesByChat.invalidate({ chatId });
    void getExpenseByChat.invalidate({ chatId });
    // Not only out of date: the edit form would start from the old values.
    void getExpenseDetails.reset({ expenseId: id });
    invalidateBalances();
  };

  const takeBack = (id: string) => {
    setPendingExpense(id, undefined);
    setRowMoment(undefined);
    // It may have been saved after all, when only the answer got lost.
    void getAllExpensesByChat.invalidate({ chatId });
  };

  /**
   * `values` is what the form had, to open it with again if this fails. The ID
   * is the same before and after saving, so that its row stays the same, and
   * the same when trying again, so that it cannot be saved twice.
   */
  const create = async (
    input: ExpenseInput,
    values: unknown,
    id: string = crypto.randomUUID()
  ) => {
    const row = toRow(id, input);
    setPendingExpense(id, { chatId, row });
    setRowMoment({ id, kind: "new" });
    try {
      await inTime(createExpense.mutateAsync({ ...input, id }));
    } catch (error) {
      takeBack(id);
      if (isAlreadySaved(error)) {
        invalidateBalances();
        show({
          title: "This expense was already saved",
          description: "Open it in the list to change it.",
        });
        return;
      }
      saveFormDraft(addExpenseDraftKey(chatId, id), values);
      sayFailed("Could not save the expense", error, () =>
        navigate({
          to: "/chat/$chatId/add-expense",
          params: { chatId: String(chatId) },
          search: { title: "", prevTab: "transaction", retry: id },
        })
      );
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await keep(id, row);
  };

  const update = async (id: string, input: ExpenseInput, values: unknown) => {
    const before = (
      getAllExpensesByChat.getData({ chatId }) as
        | ExpenseTransaction[]
        | undefined
    )?.find((expense) => expense.id === id);
    const row = toRow(id, input, before);
    setPendingExpense(id, { chatId, row });
    setRowMoment({ id, kind: "edited", before });
    try {
      await inTime(updateExpense.mutateAsync({ ...input, expenseId: id }));
    } catch (error) {
      takeBack(id);
      saveFormDraft(editExpenseDraftKey(id), values);
      sayFailed("Could not update the expense", error, () =>
        navigate({
          to: "/chat/$chatId/edit-expense/$expenseId",
          params: { chatId: String(chatId), expenseId: id },
          search: { title: "✍️ Edit Expense", prevTab: "transaction" },
        })
      );
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    await keep(id, row);
  };

  /** Rejects when it fails, for the button to say so. */
  const remove = async (expense: ExpenseTransaction) => {
    const { id } = expense;
    setPendingExpense(id, { chatId, row: expense });
    try {
      await inTime(deleteExpense.mutateAsync({ expenseId: id }));
    } catch (error) {
      takeBack(id);
      throw error;
    }
    invalidateBalances();
    // Only leaves the list once it is really gone.
    void tossRow(id).then(() => keep(id, null));
  };

  return { create, update, remove };
};
