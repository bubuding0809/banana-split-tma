import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { Calendar } from "lucide-react";
import { useEffect, useState } from "react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { preloadBanana } from "@repo/wrapped/Banana";
import AmountSection from "@/components/form/AmountSection";
import DescriptionSection from "@/components/form/DescriptionSection";
import { DateCell } from "@/components/form/FormCells";
import {
  PersonRadioCell,
  PersonRadioSection,
} from "@/components/form/PersonCells";
import StepForm from "@/components/form/StepForm";
import { useAppForm, useFormDraftCache } from "@/hooks";
import { useBananaRemark } from "@/hooks/useBananaRemark";
import { formatDateKey, normalizeDateToMidnight } from "@/utils/date";
import { readFormDraft } from "@/utils/formDraft";
import { trpc } from "@/utils/trpc";
import { setRowMoment } from "../Moments/rowMoment";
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
  amount: isValidAmount(amount) ? undefined : "How much was it?",
  description: isValidDescription(description)
    ? undefined
    : "Give me a word or two!",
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
  // How often the user tried to go on from the first step.
  const [tries, setTries] = useState(0);
  const [whoTries, setWhoTries] = useState(0);
  const { remark, say, hush } = useBananaRemark<"currency">();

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
        const { id } = await createSettlement.mutateAsync({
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
        setRowMoment({ id, kind: "new" });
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
      utils.chat.getBulkChatDebts.invalidate({ chatId });
      utils.settlement.invalidate();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      leaveTo("transaction");
    },
  });
  useEffect(() => preloadBanana("cash"), []);
  const finishDraft = useFormDraftCache(draftKey, form);

  const values = useStore(form.store, (state) => state.values);
  const submitting = useStore(form.store, (state) => state.isSubmitting);
  const problems = problemsOf(values);
  const errors: Partial<typeof problems> = tries > 0 ? problems : {};
  const problem = errors.amount || errors.description || errors.date;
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
      setWhoTries((count) => count + 1);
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
            onCurrencyChange={(next) => {
              form.setFieldValue("currency", next);
              const usual = chat?.baseCurrency;
              if (usual && next !== usual)
                say("currency", `We usually use ${usual}`);
              else hush();
            }}
            remark={problem ? undefined : (remark ?? undefined)}
            error={errors.amount}
            tries={tries}
          />
          <DescriptionSection
            value={values.description}
            maxLength={PAYMENT_DESCRIPTION_MAX}
            placeholder="e.g. Concert tickets"
            onChange={(next) => form.setFieldValue("description", next)}
            error={errors.description}
            otherError={errors.date}
            tries={tries}
            problemAbove={Boolean(errors.amount)}
            bananaAway={Boolean(errors.amount || (!problem && remark))}
          >
            <DateCell
              icon={
                <IconTile color="red">
                  <Calendar />
                </IconTile>
              }
              label="Transaction Date"
              value={values.date}
              max={formatDateKey(new Date())}
              empty="Select date"
              onChange={(next) => form.setFieldValue("date", next)}
            />
          </DescriptionSection>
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
            <TabsList
              className="mx-(--page-x) mb-(--section-gap)"
              aria-label="Direction"
            >
              {Object.entries(DIRECTIONS).map(([direction, { tab }]) => (
                <TabsTrigger key={direction} value={direction}>
                  {tab}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <PersonRadioSection
            title={DIRECTIONS[values.direction].title}
            banana={values.direction === "paid" ? "cash" : "loving-it"}
            error={
              whoTries > 0 && !values.counterpartyId && "Pick someone first!"
            }
            tries={whoTries}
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
