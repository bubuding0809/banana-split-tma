import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { preloadBanana } from "@repo/wrapped/Banana";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useBackToChat, useLeaveToChat } from "@/hooks/useLeaveToChat";
import { readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { setRowMoment } from "../Moments/rowMoment";
import { formOpts } from "./AddExpenseForm";
import ExpenseForm from "./ExpenseForm";
import { presetToTemplate } from "./recurrencePresets";
import { toExpenseInput } from "./toExpenseInput";
import { addExpenseDraftKey, useSaveExpense } from "./useSaveExpense";

const routeApi = getRouteApi("/_tma/chat/$chatId_/add-expense");

const AddExpensePage = ({ chatId }: { chatId: number }) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const navigate = routeApi.useNavigate();
  const { prevTab, currentFormStep, membersExpanded, retry } =
    routeApi.useSearch();
  const leave = useLeaveToChat(chatId);
  const back = useBackToChat(chatId);
  const { show } = useSnackbar();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  trpc.chat.getMembers.usePrefetchQuery({ chatId });
  const { create } = useSaveExpense(chatId);
  const createWithRecurrence =
    trpc.expense.createExpenseWithRecurrence.useMutation();

  // Survives a trip to the category settings and back.
  const draftKey = addExpenseDraftKey(chatId, retry);
  const [draft] = useState(() =>
    readFormDraft<typeof formOpts.defaultValues>(draftKey)
  );

  // A second tap while the page goes away must not save it twice.
  const left = useRef(false);
  const form = useAppForm({
    ...formOpts,
    defaultValues: draft
      ? // One from before an update can miss a newer field.
        { ...formOpts.defaultValues, ...draft }
      : {
          ...formOpts.defaultValues,
          payee: String(userId),
          currency: chat?.baseCurrency ?? "SGD",
        },
    onSubmit: async ({ value }) => {
      if (left.current) return;
      const expense = {
        ...toExpenseInput(value, { chatId, userId }),
        threadId: chat?.threadId ? Number(chat.threadId) : undefined,
      };
      const { recurrence } = value;
      const finish = () => {
        left.current = true;
        finishDraft();
        leave({ selectedTab: "transaction", selectedCurrency: value.currency });
      };
      if (recurrence.preset === "NONE") {
        void create(expense, value, retry);
        finish();
        return;
      }
      // Also makes a schedule, which fails more often, so this one waits.
      try {
        const { expenseId } = await createWithRecurrence.mutateAsync({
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
        setRowMoment({ id: expenseId, kind: "new" });
      } catch (error) {
        console.error("Failed to create expense", error);
        show({
          title: "Could not save the expense",
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      hapticFeedback.notificationOccurred.ifAvailable("success");
      finish();
    },
  });

  // The form can open with the currency of the last visit. Follows the group's
  // until the user picks one or types an amount, which is meant in the currency
  // next to it.
  const baseCurrency = chat?.baseCurrency;
  useEffect(() => {
    if (!baseCurrency || draft || form.getFieldMeta("currency")?.isDirty)
      return;
    const { amount, currency } = form.state.values;
    if (!amount && currency !== baseCurrency)
      form.setFieldValue("currency", baseCurrency, { dontUpdateMeta: true });
  }, [baseCurrency, draft, form]);

  // For the welcome of its row in the list.
  useEffect(() => preloadBanana("loving-it"), []);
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
      onLeave={() => back({ selectedTab: prevTab })}
    />
  );
};

export default AddExpensePage;
