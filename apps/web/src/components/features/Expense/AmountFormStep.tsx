import { useStore } from "@tanstack/react-form";
import { Calendar } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import AmountSection from "@/components/form/AmountSection";
import BananaHeader from "@/components/form/BananaHeader";
import { DateCell } from "@/components/form/FormCells";
import { withForm } from "@/hooks";
import { formatDateKey } from "@/utils/date";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import CategoryRow from "./CategoryRow";
import ConvertedAmountCell from "./ConvertedAmountCell";
import DescriptionSection from "./DescriptionSection";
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

    const dateError = errors.date ?? errors.recurrence;

    return (
      <>
        <AmountSection
          autoFocus
          bananaErrors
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
        <DescriptionSection
          value={values.description}
          maxLength={DESCRIPTION_MAX}
          onChange={(next) => form.setFieldValue("description", next)}
          error={errors.description}
          tries={tries}
          problemAbove={Boolean(errors.amount)}
          bananaAway={Boolean(
            errors.amount || (!errors.description && dateError)
          )}
        >
          <Separator className="mx-4" />
          <CategoryRow
            chatId={chatId}
            categoryId={values.categoryId}
            onPick={(categoryId) => {
              form.setFieldValue("categoryId", categoryId);
            }}
            pickerOpen={categoryPickerOpen}
            onPickerOpenChange={onCategoryPickerOpenChange}
          />
        </DescriptionSection>
        <Section>
          {dateError && !errors.amount && !errors.description && (
            <BananaHeader banana={null} error={dateError} tries={tries}>
              Date
            </BananaHeader>
          )}
          <SectionContent>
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
          </SectionContent>
        </Section>
      </>
    );
  },
});

export default AmountFormStep;
