import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useLeaveToChat } from "@/hooks/useLeaveToChat";
import { formatCurrencyWithCode } from "@/utils/financial";
import { readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { useLanding } from "../Moments/useMoment";
import { formOpts } from "./AddExpenseForm";
import ExpenseForm from "./ExpenseForm";
import { formatRecurrenceSummary, presetToTemplate } from "./recurrencePresets";
import { toExpenseInput } from "./toExpenseInput";

const routeApi = getRouteApi("/_tma/chat/$chatId_/add-expense");

const AddExpensePage = ({ chatId }: { chatId: number }) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const navigate = routeApi.useNavigate();
  const { prevTab, currentFormStep, membersExpanded } = routeApi.useSearch();
  const leave = useLeaveToChat(chatId);
  const { show } = useSnackbar();
  const { land } = useLanding();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  trpc.chat.getMembers.usePrefetchQuery({ chatId });
  const { data: categories } = trpc.category.listByChat.useQuery({ chatId });
  const createExpense = trpc.expense.createExpense.useMutation();
  const createWithRecurrence =
    trpc.expense.createExpenseWithRecurrence.useMutation();

  // Survives a trip to the category settings and back.
  const draftKey = `add-expense:${chatId}`;
  const [draft] = useState(() =>
    readFormDraft<typeof formOpts.defaultValues>(draftKey)
  );

  const form = useAppForm({
    ...formOpts,
    defaultValues: draft
      ? draft
      : {
          ...formOpts.defaultValues,
          payee: String(userId),
          currency: chat?.baseCurrency ?? "SGD",
        },
    onSubmit: async ({ value }) => {
      let id: string;
      try {
        const expense = {
          ...toExpenseInput(value, { chatId, userId }),
          threadId: chat?.threadId ? Number(chat.threadId) : undefined,
        };
        const { recurrence } = value;
        if (recurrence.preset === "NONE")
          ({ id } = await createExpense.mutateAsync(expense));
        else
          ({ expenseId: id } = await createWithRecurrence.mutateAsync({
            expense,
            recurrence: {
              ...presetToTemplate({
                ...recurrence,
                // The last day still counts, and AWS stops before the end date.
                endDate: recurrence.endDate
                  ? new Date(`${recurrence.endDate}T23:59:59`)
                  : undefined,
              }),
              timezone: chat?.timezone ?? "Asia/Singapore",
            },
          }));
      } catch (error) {
        console.error("Failed to create expense", error);
        show({
          title: "Could not save the expense",
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      finishDraft();
      const { recurrence, participants } = value;
      const repeats = recurrence.preset !== "NONE";
      hapticFeedback.notificationOccurred.ifAvailable("success");
      land({
        id,
        name: repeats ? "scheduled" : "added",
        date: new Date(`${value.date}T00:00:00`),
        emoji:
          categories?.items.find((item) => item.id === value.categoryId)
            ?.emoji ?? "❓",
        title: value.description.trim(),
        description: repeats
          ? formatRecurrenceSummary({
              ...presetToTemplate({ ...recurrence, endDate: undefined }),
              endDate: null,
            })
          : participants.length > 1
            ? `Split ${participants.length} ways`
            : "Not split",
        amount: formatCurrencyWithCode(Number(value.amount), value.currency),
        onCovered: () =>
          void leave({
            selectedTab: "transaction",
            selectedCurrency: value.currency,
          }),
      });
    },
  });
  const finishDraft = useFormDraftCache(draftKey, form);

  return (
    <ExpenseForm
      form={form}
      chatId={chatId}
      isEditMode={false}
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
      onLeave={() => leave({ selectedTab: prevTab, title: "" })}
    />
  );
};

export default AddExpensePage;
