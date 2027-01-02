import { useStore } from "@tanstack/react-form";
import { Calendar } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import AmountSection from "@/components/form/AmountSection";
import BananaHeader from "@/components/form/BananaHeader";
import DescriptionSection from "@/components/form/DescriptionSection";
import { DateCell } from "@/components/form/FormCells";
import { categoryBanana } from "@/components/features/Category";
import { withForm } from "@/hooks";
import { useBananaRemark } from "@/hooks/useBananaRemark";
import { formatDateKey, formatExpenseDateCompact } from "@/utils/date";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import CategoryRow from "./CategoryRow";
import ConvertedAmountCell from "./ConvertedAmountCell";
import RepeatAndEndDateSection from "./RepeatAndEndDateSection";
import { nextUpcomingOccurrence, presetToTemplate } from "./recurrencePresets";

export const DESCRIPTION_MAX = 60;

export interface AmountStepErrors {
  amount?: string;
  description?: string;
  date?: string;
  recurrence?: string;
}

/** When a repeating expense comes back, or null when it does not. */
const nextDate = ({
  date,
  recurrence,
}: Pick<typeof formOpts.defaultValues, "date" | "recurrence">) => {
  if (recurrence.preset === "NONE" || !date) return null;
  const { endDate, ...rest } = recurrence;
  const next = nextUpcomingOccurrence(
    new Date(`${date}T00:00:00`),
    presetToTemplate(rest)
  );
  if (endDate && next > new Date(`${endDate}T23:59:59`)) return null;
  return formatExpenseDateCompact(next);
};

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

    const { remark, at, say, hush } = useBananaRemark<
      "currency" | "category" | "repeat"
    >();
    // There is one Banana, and it goes to where the first problem is.
    const dateError =
      !errors.amount &&
      !errors.description &&
      (errors.date ?? errors.recurrence);
    const problem = errors.amount || errors.description || dateError;
    const next = nextDate(values);
    const { categoryId } = values;

    return (
      <>
        <AmountSection
          autoFocus
          chatId={chatId}
          amount={amount}
          currency={currency}
          onAmountChange={(next) => form.setFieldValue("amount", next)}
          onCurrencyChange={(next) => {
            form.setFieldValue("currency", next);
            const usual = chat?.baseCurrency;
            if (usual && next !== usual)
              say("currency", `We usually use ${usual}`);
            else hush();
          }}
          remark={problem ? undefined : at("currency")}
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
                hush();
              }}
            />
          )}
        </AmountSection>
        <DescriptionSection
          value={values.description}
          maxLength={DESCRIPTION_MAX}
          placeholder="e.g. Supper at Paradise Biryani"
          onChange={(next) => form.setFieldValue("description", next)}
          error={errors.description}
          tries={tries}
          problemAbove={Boolean(errors.amount)}
          mood={categoryId ? categoryBanana(categoryId).banana : undefined}
          remark={problem ? undefined : at("category")}
          bananaAway={
            problem
              ? !errors.description || Boolean(errors.amount)
              : Boolean(remark && remark.spot !== "category")
          }
        >
          <Separator className="android:ml-[21px] android:mr-0 mx-4" />
          <CategoryRow
            chatId={chatId}
            categoryId={categoryId}
            byApp={values.categoryBy === "app"}
            onPick={(picked) => {
              form.setFieldValue("categoryBy", "user");
              form.setFieldValue("categoryId", picked);
              if (picked) say("category", categoryBanana(picked).text);
              else hush();
            }}
            pickerOpen={categoryPickerOpen}
            onPickerOpenChange={onCategoryPickerOpenChange}
          />
        </DescriptionSection>
        <Section>
          {/* Stays while it repeats, so the rows below move only once. */}
          {(dateError || next) && (
            <BananaHeader
              banana={!problem && at("repeat") ? "dancing" : null}
              error={dateError}
              remark={problem ? undefined : at("repeat")}
              tries={tries}
            >
              {next ? `Next one: ${next}` : "Date"}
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
                onTurnedOn={() => say("repeat", "On repeat, got it!")}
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
