import { useStore } from "@tanstack/react-form";
import AmountSection from "@/components/form/AmountSection";
import DetailsSection from "@/components/form/DetailsSection";
import { withForm } from "@/hooks";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import CategorySection from "./CategorySection";
import ConvertedAmountCell from "./ConvertedAmountCell";
import RepeatAndEndDateSection from "./RepeatAndEndDateSection";

export const DESCRIPTION_MAX = 60;

export interface AmountStepErrors {
  amount?: string;
  description?: string;
  date?: string;
  recurrence?: string;
}

const AmountFormStep = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    isEditMode: false,
    errors: {} as AmountStepErrors,
    /** A new number moves the focus to the first field with an error. */
    tries: 0,
    categoryPickerOpen: false,
    onCategoryPickerOpenChange: (() => {}) as (open: boolean) => void,
  },
  render: function Render({
    form,
    chatId,
    isEditMode,
    errors,
    tries,
    categoryPickerOpen,
    onCategoryPickerOpenChange,
  }) {
    const values = useStore(form.store, (state) => state.values);
    const { amount, currency } = values;
    const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
    const baseCurrency = chat?.baseCurrency || "SGD";

    return (
      <>
        <AmountSection
          autoFocus
          chatId={chatId}
          amount={amount}
          currency={currency}
          onAmountChange={(next) => form.setFieldValue("amount", next)}
          onCurrencyChange={(next) => form.setFieldValue("currency", next)}
          error={errors.amount}
          tries={tries}
        >
          {amount && currency !== baseCurrency && (
            <ConvertedAmountCell
              amount={amount}
              currency={currency}
              baseCurrency={baseCurrency}
              onApply={(converted) => {
                form.setFieldValue("amount", converted);
                form.setFieldValue("currency", baseCurrency);
              }}
            />
          )}
        </AmountSection>
        <DetailsSection
          description={values.description}
          maxLength={DESCRIPTION_MAX}
          placeholder="e.g. Supper at Paradise Biryani"
          onDescriptionChange={(next) =>
            form.setFieldValue("description", next)
          }
          date={values.date}
          onDateChange={(next) => form.setFieldValue("date", next)}
          descriptionError={errors.description}
          otherErrors={[errors.date, errors.recurrence]}
          tries={tries}
          problemAbove={Boolean(errors.amount)}
        >
          {/* A saved expense cannot get a schedule: updateExpense has none. */}
          {!isEditMode && (
            <RepeatAndEndDateSection
              value={values.recurrence}
              startDate={values.date}
              onChange={({ preset, ...rest }) =>
                form.setFieldValue(
                  "recurrence",
                  preset === "NONE" ? { preset } : { preset, ...rest }
                )
              }
            />
          )}
        </DetailsSection>
        <CategorySection
          chatId={chatId}
          categoryId={values.categoryId}
          autoPicked={values.autoPicked}
          suggesting={values.suggestPending}
          onPick={(categoryId) => {
            form.setFieldValue("userTouchedCategory", true);
            form.setFieldValue("autoPicked", false);
            form.setFieldValue("categoryId", categoryId);
          }}
          pickerOpen={categoryPickerOpen}
          onPickerOpenChange={onCategoryPickerOpenChange}
        />
      </>
    );
  },
});

export default AmountFormStep;
