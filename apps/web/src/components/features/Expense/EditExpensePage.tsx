import { getRouteApi } from "@tanstack/react-router";
import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { preloadBanana } from "@repo/wrapped/Banana";
import type { RouterOutputs } from "@dko/trpc";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useBackButton } from "@/hooks/useBackButton";
import { useBackToChat } from "@/hooks/useLeaveToChat";
import { formatDateKey } from "@/utils/date";
import { readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import ExpenseForm from "./ExpenseForm";
import { toExpenseInput } from "./toExpenseInput";
import { editExpenseDraftKey, useSaveExpense } from "./useSaveExpense";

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
  const back = useBackToChat(chatId);

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { update } = useSaveExpense(chatId);
  // A second tap while the page goes away must not save it twice.
  const left = useRef(false);

  // Survives a trip to the category settings and back. Fixed for this visit,
  // so a refetch does not replace what the user is typing.
  const draftKey = editExpenseDraftKey(expenseId);
  const [defaultValues] = useState(() => ({
    ...toFormValues(expense),
    ...readFormDraft<typeof formOpts.defaultValues>(draftKey),
  }));

  // For the row in the list.
  useEffect(() => preloadBanana("wise-elder"), []);

  const form = useAppForm({
    ...formOpts,
    defaultValues,
    onSubmit: ({ value }) => {
      if (left.current) return;
      left.current = true;
      void update(
        expenseId,
        {
          ...toExpenseInput(value, { chatId, userId }),
          threadId: chat?.threadId ? Number(chat.threadId) : undefined,
        },
        value
      );
      finishDraft();
      void back({}, { selectedTab: "transaction" });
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
        back({ selectedTab: prevTab }, { selectedExpense: expenseId })
      }
    />
  );
};

const EditExpensePage = ({ chatId, expenseId }: EditExpensePageProps) => {
  const { prevTab } = routeApi.useSearch();
  const back = useBackToChat(chatId);
  const { data: expense, isLoading } = trpc.expense.getExpenseDetails.useQuery({
    expenseId,
  });
  trpc.chat.getMembers.usePrefetchQuery({ chatId });

  // The form brings its own Back button.
  useBackButton(() => back({ selectedTab: prevTab }), { active: !expense });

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
