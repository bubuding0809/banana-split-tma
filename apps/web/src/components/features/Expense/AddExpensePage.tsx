import { getRouteApi } from "@tanstack/react-router";
import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useLeaveToChat } from "@/hooks/useLeaveToChat";
import { clearFormDraft, readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import ExpenseForm from "./ExpenseForm";
import { presetToTemplate } from "./recurrencePresets";
import { toExpenseInput } from "./toExpenseInput";

const routeApi = getRouteApi("/_tma/chat/$chatId_/add-expense");

/** A little longer than the server gives the suggestion. */
const SUGGESTION_WAIT_MS = 3500;

const AddExpensePage = ({ chatId }: { chatId: number }) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const navigate = routeApi.useNavigate();
  const { prevTab, currentFormStep, membersExpanded } = routeApi.useSearch();
  const leave = useLeaveToChat(chatId);
  const { show } = useSnackbar();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  trpc.chat.getMembers.usePrefetchQuery({ chatId });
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
      ? // A suggestion that was running then has no answer now.
        { ...draft, suggestPending: false }
      : {
          ...formOpts.defaultValues,
          payee: String(userId),
          currency: chat?.baseCurrency ?? "SGD",
        },
    onSubmit: async ({ value }) => {
      try {
        // Someone fast can get here before the category suggestion does.
        const deadline = Date.now() + SUGGESTION_WAIT_MS;
        while (form.getFieldValue("suggestPending") && Date.now() < deadline)
          await new Promise((resolve) => setTimeout(resolve, 50));

        const expense = {
          ...toExpenseInput(value, { chatId, userId }),
          categoryId: form.getFieldValue("categoryId"),
          threadId: chat?.threadId ? Number(chat.threadId) : undefined,
        };
        const { recurrence } = value;
        if (recurrence.preset === "NONE")
          await createExpense.mutateAsync(expense);
        else
          await createWithRecurrence.mutateAsync({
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
          });
      } catch (error) {
        console.error("Failed to create expense", error);
        show({
          title: "Could not save the expense",
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      clearFormDraft(draftKey);
      leave({ selectedTab: "transaction", selectedCurrency: value.currency });
    },
  });
  useFormDraftCache(draftKey, form);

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
