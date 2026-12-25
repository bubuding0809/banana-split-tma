import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { useEffect, useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import AmountSection from "@/components/form/AmountSection";
import DetailsSection from "@/components/form/DetailsSection";
import {
  PersonRadioCell,
  PersonRadioSection,
} from "@/components/form/PersonCells";
import StepForm from "@/components/form/StepForm";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { formatDateKey, normalizeDateToMidnight } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { useMoment } from "../Moments/useMoment";
import {
  isValidAmount,
  isValidDescription,
  type PaymentDirection,
  type RecordPaymentValues,
  resolveInitialValues,
  soleCounterpartyId,
  toNotificationNames,
  toParties,
} from "./recordPayment";
import { PAYMENT_DESCRIPTION_MAX, paymentFormOpts } from "./RecordPaymentForm";

const routeApi = getRouteApi("/_tma/chat/$chatId_/record-payment");
const STEPS = ["Amount", "Who"];
const DIRECTIONS: Record<PaymentDirection, { tab: string; title: string }> = {
  paid: { tab: "I paid", title: "Paid to?" },
  received: { tab: "I received", title: "Received from?" },
};

const problemsOf = ({ amount, description, date }: RecordPaymentValues) => ({
  amount: isValidAmount(amount) ? undefined : "An amount is required",
  description: isValidDescription(description)
    ? undefined
    : "A Description is required",
  date: !date
    ? "A date is required"
    : date > formatDateKey(new Date())
      ? "Date cannot be in the future"
      : undefined,
});

const RecordPaymentPage = ({ chatId }: { chatId: number }) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const navigate = routeApi.useNavigate();
  const globalNavigate = useNavigate();
  const search = routeApi.useSearch();
  const { prevTab, currentFormStep: step } = search;
  const { show } = useSnackbar();
  const showMoment = useMoment("paid");
  // How often the user tried to go on from the first step.
  const [tries, setTries] = useState(0);

  const utils = trpc.useUtils();
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: members } = trpc.chat.getMembers.useQuery({ chatId });
  const createSettlement = trpc.settlement.createSettlement.useMutation();

  const draftKey = `record-payment:${chatId}`;
  const [initialValues] = useState(() =>
    resolveInitialValues({
      prefill: search,
      draft: readFormDraft<RecordPaymentValues>(draftKey),
      baseCurrency: chat?.baseCurrency ?? "SGD",
      today: formatDateKey(new Date()),
    })
  );

  const setStep = (currentFormStep: number) =>
    navigate({ search: (prev) => ({ ...prev, currentFormStep }) });
  const leaveTo = (selectedTab: "balance" | "transaction") =>
    globalNavigate({
      to: "/chat/$chatId",
      params: { chatId: String(chatId) },
      search: { selectedTab },
    });

  const form = useAppForm({
    ...paymentFormOpts,
    defaultValues: initialValues,
    onSubmit: async ({ value }) => {
      const counterparty = members?.find(
        ({ id }) => String(id) === value.counterpartyId
      );
      if (!counterparty || !tUserData?.firstName) {
        hapticFeedback.notificationOccurred.ifAvailable("error");
        show({
          title: "Couldn't find that member",
          description: "Please pick someone again.",
        });
        return;
      }
      try {
        await createSettlement.mutateAsync({
          chatId,
          ...toParties(value.direction, userId, Number(counterparty.id)),
          amount: Number(value.amount),
          currency: value.currency,
          description: value.description.trim(),
          date: normalizeDateToMidnight(new Date(`${value.date}T00:00:00`)),
          sendNotification: true,
          notificationKind: "payment",
          threadId: chat?.threadId ? Number(chat.threadId) : undefined,
          ...toNotificationNames(
            value.direction,
            { firstName: tUserData.firstName },
            counterparty
          ),
        });
      } catch (error) {
        console.error("Failed to record payment", error);
        hapticFeedback.notificationOccurred.ifAvailable("error");
        show({
          title: "Could not record the payment",
          description:
            error instanceof Error ? error.message : "Please try again.",
        });
        return;
      }
      finishDraft();
      utils.chat.getDebtorsMultiCurrency.invalidate({ chatId, userId });
      utils.chat.getCreditorsMultiCurrency.invalidate({ chatId, userId });
      utils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId });
      utils.settlement.invalidate();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      showMoment({
        name: value.direction,
        note: [
          value.direction === "paid"
            ? `You paid ${counterparty.firstName}`
            : `${counterparty.firstName} paid you`,
          formatCurrencyWithCode(Number(value.amount), value.currency),
        ],
      });
      leaveTo("transaction");
    },
  });
  const finishDraft = useFormDraftCache(draftKey, form);

  const values = useStore(form.store, (state) => state.values);
  const submitting = useStore(form.store, (state) => state.isSubmitting);
  const problems = problemsOf(values);
  const errors: Partial<typeof problems> = tries > 0 ? problems : {};
  const others = (members ?? []).filter(({ id }) => Number(id) !== userId);

  // With one other member there is nothing to choose.
  useEffect(() => {
    if (step !== 1 || form.getFieldValue("counterpartyId")) return;
    const sole = soleCounterpartyId(members, userId);
    if (sole) form.setFieldValue("counterpartyId", sole);
  }, [step, form, members, userId]);

  const handleNext = () => {
    const current = form.state.values;
    if (step === 0) {
      const blocked = Object.values(problemsOf(current)).some(Boolean);
      setTries((count) => count + 1);
      hapticFeedback.notificationOccurred.ifAvailable(
        blocked ? "warning" : "success"
      );
      if (!blocked) setStep(1);
      return;
    }
    if (!current.counterpartyId) {
      hapticFeedback.notificationOccurred.ifAvailable("warning");
      show({
        title: "Pick a member first",
        description: "Choose who you paid or who paid you.",
      });
      return;
    }
    form.handleSubmit();
  };

  return (
    <StepForm
      steps={STEPS}
      current={step}
      submitText="Record payment"
      submitting={submitting}
      onNext={handleNext}
      onBack={() => (step > 0 ? setStep(0) : leaveTo(prevTab))}
    >
      {step === 0 ? (
        <>
          <AmountSection
            autoFocus
            chatId={chatId}
            amount={values.amount}
            currency={values.currency}
            onAmountChange={(next) => form.setFieldValue("amount", next)}
            onCurrencyChange={(next) => form.setFieldValue("currency", next)}
            error={errors.amount}
            tries={tries}
          />
          <DetailsSection
            description={values.description}
            maxLength={PAYMENT_DESCRIPTION_MAX}
            placeholder="e.g. Concert tickets"
            onDescriptionChange={(next) =>
              form.setFieldValue("description", next)
            }
            date={values.date}
            onDateChange={(next) => form.setFieldValue("date", next)}
            descriptionError={errors.description}
            otherErrors={[errors.date]}
            tries={tries}
            problemAbove={Boolean(errors.amount)}
          />
        </>
      ) : (
        <>
          <Tabs
            value={values.direction}
            onValueChange={(next) => {
              hapticFeedback.selectionChanged.ifAvailable();
              form.setFieldValue("direction", next as PaymentDirection);
            }}
          >
            <TabsList className="mx-4 mb-6" aria-label="Direction">
              {Object.entries(DIRECTIONS).map(([direction, { tab }]) => (
                <TabsTrigger key={direction} value={direction}>
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <PersonRadioSection
            title={DIRECTIONS[values.direction].title}
            value={values.counterpartyId}
            onValueChange={(id) => form.setFieldValue("counterpartyId", id)}
          >
            {others.map((member) => (
              <PersonRadioCell key={String(member.id)} person={member} />
            ))}
          </PersonRadioSection>
        </>
      )}
    </StepForm>
  );
};

export default RecordPaymentPage;
