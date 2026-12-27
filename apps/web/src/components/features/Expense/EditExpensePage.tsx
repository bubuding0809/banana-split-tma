import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { preloadBanana } from "@repo/wrapped/Banana";
import type { RouterOutputs } from "@dko/trpc";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useBackButton } from "@/hooks/useBackButton";
import { useLeaveToChat } from "@/hooks/useLeaveToChat";
import { formatDateKey } from "@/utils/date";
import { readFormDraft } from "@/utils/formDraft";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { trpc } from "@/utils/trpc";
import { setRowMoment } from "../Moments/rowMoment";
import { formOpts } from "./AddExpenseForm";
import ExpenseForm from "./ExpenseForm";
import { toExpenseInput } from "./toExpenseInput";

const routeApi = getRouteApi("/_tma/chat/$chatId_/edit-expense/$expenseId");

interface EditExpensePageProps {
  chatId: number;
  expenseId: string;
}

type Expense = NonNullable<RouterOutputs["expense"]["getExpenseDetails"]>;

const toFormValues = (expense: Expense): typeof formOpts.defaultValues => {
  // Only the amounts are saved, not the number of shares, so those start over.
  const isShares = expense.splitMode === "SHARES";
  return {
    ...formOpts.defaultValues,
    amount: String(expense.amount),
    description: expense.description,
    date: formatDateKey(new Date(expense.date)),
    payee: String(expense.payerId),
    currency: expense.currency,
    splitMode: expense.splitMode,
    participants: isShares
      ? []
      : expense.participants.map(({ id }) => String(id)),
    customSplits: isShares
      ? []
      : expense.shares.map((share) => ({
          userId: String(share.userId),
          amount: String(share.amount),
        })),
    categoryId: expense.categoryId ?? null,
  };
};

const EditForm = ({
  chatId,
  expenseId,
  expense,
}: EditExpensePageProps & { expense: Expense }) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const navigate = routeApi.useNavigate();
  const { prevTab, currentFormStep, membersExpanded } = routeApi.useSearch();
  const leave = useLeaveToChat(chatId);
  const { show } = useSnackbar();

  const utils = trpc.useUtils();
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const updateExpense = trpc.expense.updateExpense.useMutation();

  // Survives a trip to the category settings and back. Fixed for this visit,
  // so a refetch does not replace what the user is typing.
  const draftKey = `edit-expense:${expenseId}`;
  const [defaultValues] = useState(
    () =>
      readFormDraft<typeof formOpts.defaultValues>(draftKey) ??
      toFormValues(expense)
  );

  // For the row in the list.
  useEffect(() => preloadBanana("wise-elder"), []);

  const form = useAppForm({
    ...formOpts,
    defaultValues,
    onSubmit: async ({ value }) => {
      try {
        await updateExpense.mutateAsync({
          ...toExpenseInput(value, { chatId, userId }),
          expenseId,
          threadId: chat?.threadId ? Number(chat.threadId) : undefined,
        });
      } catch (error) {
        console.error("Failed to update expense", error);
        show({
          title: "Could not update the expense",
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      // The list still has it as it was, and shows what changed.
      const expenses = utils.expense.getAllExpensesByChat.getData({
        chatId,
      }) as ExpenseTransaction[] | undefined;
      setRowMoment({
        id: expenseId,
        kind: "edited",
        before: expenses?.find(({ id }) => id === expenseId),
      });
      utils.expense.getAllExpensesByChat.invalidate({ chatId });
      utils.expense.getExpenseByChat.invalidate({ chatId });
      utils.currency.getCurrenciesWithBalance.invalidate({ userId, chatId });
      utils.expense.getExpenseDetails.invalidate({ expenseId });
      finishDraft();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      leave({ selectedTab: "transaction" });
    },
  });
  const finishDraft = useFormDraftCache(draftKey, form);

  return (
    <ExpenseForm
      form={form}
      chatId={chatId}
      isEditMode
      step={currentFormStep}
      onStepChange={(step) =>
        navigate({ search: (prev) => ({ ...prev, currentFormStep: step }) })
      }
      membersExpanded={membersExpanded}
      onToggleMembers={() =>
        navigate({
          search: (prev) => ({
            ...prev,
            membersExpanded: !prev.membersExpanded,
          }),
        })
      }
      onLeave={() =>
        leave({ selectedTab: prevTab, selectedExpense: expenseId })
      }
    />
  );
};

const EditExpensePage = ({ chatId, expenseId }: EditExpensePageProps) => {
  const { prevTab } = routeApi.useSearch();
  const leave = useLeaveToChat(chatId);
  const { data: expense, isLoading } = trpc.expense.getExpenseDetails.useQuery({
    expenseId,
  });
  trpc.chat.getMembers.usePrefetchQuery({ chatId });

  // The form brings its own Back button.
  useBackButton(() => leave({ selectedTab: prevTab }), { active: !expense });

  if (!expense)
    return (
      <LoadingScreen>
        {isLoading ? "Loading expense..." : "Couldn't load this expense."}
      </LoadingScreen>
    );
  return (
    <EditForm
      key={expenseId}
      chatId={chatId}
      expenseId={expenseId}
      expense={expense}
    />
  );
};

export default EditExpensePage;
