import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { useState } from "react";
import StepForm from "@/components/form/StepForm";
import { withForm } from "@/hooks";
import { formOpts } from "./AddExpenseForm";
import { expenseFormSchema } from "./AddExpenseForm.type";
import AmountFormStep, { type AmountStepErrors } from "./AmountFormStep";
import { consumePickerReopen } from "./categoryPickerReopen";
import PayeeFormStep from "./PayeeFormStep";
import SplitModeFormStep from "./SplitModeFormStep";
import { splitProblem } from "./splitProblem";
import { useCategoryAutoSuggest } from "./useCategoryAutoSuggest";

const STEPS = ["Amount", "Paid by", "Split Mode"];
const AMOUNT_FIELDS = [
  "amount",
  "description",
  "date",
  "recurrence",
] as const satisfies (keyof AmountStepErrors)[];

type ExpenseValues = typeof formOpts.defaultValues;

/** The first problem of each field, by field. */
const problemsOf = (values: ExpenseValues): Record<string, string> => {
  const result = expenseFormSchema.safeParse(values);
  const problems: Record<string, string> = {};
  for (const { path, message } of result.error?.issues ?? [])
    problems[String(path[0])] ??= message;
  // The schema only checks that there is some text.
  if (!problems.amount && !(Number(values.amount) > 0))
    problems.amount = "An amount is required";
  return problems;
};

/** The steps for adding and for editing an expense. */
const ExpenseForm = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    isEditMode: false,
    step: 0,
    onStepChange: (() => {}) as (step: number) => void,
    membersExpanded: false,
    onToggleMembers: () => {},
    /** Back from the first step. */
    onLeave: () => {},
  },
  render: function Render({
    form,
    chatId,
    isEditMode,
    step,
    onStepChange,
    membersExpanded,
    onToggleMembers,
    onLeave,
  }) {
    const values = useStore(form.store, (state) => state.values);
    const submitting = useStore(form.store, (state) => state.isSubmitting);
    // How often the user tried to go on from the first and the last step.
    const [amountTries, setAmountTries] = useState(0);
    const [splitTried, setSplitTried] = useState(false);
    const [pickingCategory, setPickingCategory] = useState(() =>
      consumePickerReopen(chatId)
    );
    const submitText = isEditMode ? "Update 🚀" : "Save 🚀";

    // Lives here, because a step unmounts when the user moves on.
    useCategoryAutoSuggest({
      chatId,
      description: values.description,
      // Never replace the category of a saved expense.
      enabled: !isEditMode && !values.userTouchedCategory && !values.categoryId,
      onPendingChange: (pending) =>
        form.setFieldValue("suggestPending", pending),
      onMatch: (categoryId) => {
        form.setFieldValue("categoryId", categoryId);
        form.setFieldValue("autoPicked", true);
      },
      onChange: () => {
        if (step !== 0) onStepChange(0);
        setPickingCategory(true);
      },
    });

    const problems = problemsOf(values);
    const errors: AmountStepErrors = {};
    for (const field of AMOUNT_FIELDS)
      if (amountTries > 0 || form.getFieldMeta(field)?.isTouched)
        errors[field] = problems[field];

    const handleNext = () => {
      // Read now: a tap can come before the last change is rendered.
      const current = form.state.values;
      const currentProblems = problemsOf(current);
      const blocked =
        step === 0
          ? AMOUNT_FIELDS.some((field) => currentProblems[field])
          : step === 1
            ? Boolean(currentProblems.payee)
            : splitProblem(current) !== null;
      if (step === 0) setAmountTries((tries) => tries + 1);
      if (step === 2) setSplitTried(true);
      hapticFeedback.notificationOccurred.ifAvailable(
        blocked ? "warning" : "success"
      );
      if (blocked) return;
      if (step < STEPS.length - 1) onStepChange(step + 1);
      else form.handleSubmit();
    };

    return (
      <StepForm
        steps={STEPS}
        current={step}
        submitText={submitText}
        submitting={submitting}
        onNext={handleNext}
        onBack={() => (step > 0 ? onStepChange(step - 1) : onLeave())}
      >
        {step === 0 && (
          <AmountFormStep
            form={form}
            chatId={chatId}
            isEditMode={isEditMode}
            errors={errors}
            tries={amountTries}
            categoryPickerOpen={pickingCategory}
            onCategoryPickerOpenChange={setPickingCategory}
          />
        )}
        {step === 1 && (
          <PayeeFormStep
            form={form}
            chatId={chatId}
            membersExpanded={membersExpanded}
            onToggleMembers={onToggleMembers}
          />
        )}
        {step === 2 && (
          <SplitModeFormStep
            form={form}
            chatId={chatId}
            showProblem={splitTried}
            submitText={submitText}
            onSubmit={handleNext}
          />
        )}
      </StepForm>
    );
  },
});

export default ExpenseForm;
