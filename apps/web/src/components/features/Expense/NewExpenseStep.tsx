import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { Calendar, ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import { Button } from "@repo/ui/components/button";
import { Cell } from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Textarea } from "@repo/ui/components/input";
import { NumberPad } from "@repo/ui/components/number-pad";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import { preloadBanana } from "@repo/wrapped/Banana";
import BananaSays from "@repo/wrapped/BananaSays";
import { DateCell, FormErrors } from "@/components/form/FormCells";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import { withForm } from "@/hooks";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import { formatDateKey } from "@/utils/date";
import { trpc } from "@/utils/trpc";
import { formOpts } from "./AddExpenseForm";
import { type AmountStepErrors, DESCRIPTION_MAX } from "./AmountFormStep";
import CategorySection from "./CategorySection";
import ConvertedAmountCell from "./ConvertedAmountCell";
import RepeatAndEndDateSection from "./RepeatAndEndDateSection";

const bananaFor = (description: string, amount: string) => {
  if (!description.trim())
    return { banana: "questioning", text: "What was this for?" } as const;
  if (!(Number(amount) > 0))
    return { banana: "questioning", text: "How much was it?" } as const;
  return { banana: "loving-it", text: "Got it! Who paid?" } as const;
};

/** The first step of a new expense: Banana asks, and the number pad is out. */
const NewExpenseStep = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    errors: {} as AmountStepErrors,
    /** A new number moves the focus to the first field with an error. */
    tries: 0,
    categoryPickerOpen: false,
    onCategoryPickerOpenChange: (() => {}) as (open: boolean) => void,
  },
  render: function Render({
    form,
    chatId,
    errors,
    tries,
    categoryPickerOpen,
    onCategoryPickerOpenChange,
  }) {
    const { amount, currency, description, date, recurrence, categoryId } =
      useStore(form.store, (state) => state.values);
    const userId = useSignal(initData.user)?.id ?? 0;
    const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
    const baseCurrency = chat?.baseCurrency || "SGD";
    const [pickingCurrency, setPickingCurrency] = useState(false);
    // Then the phone's keyboard takes the place of the number pad. It is back
    // with the amount, not on blur: it would slide under a tap on a row.
    const [typingWords, setTypingWords] = useState(false);

    const descriptionError = useId();
    const amountError = useId();
    const descriptionInput = useRef<HTMLTextAreaElement>(null);
    const amountInput = useRef<HTMLInputElement>(null);
    useFocusFirstProblem(amountInput, tries, Boolean(errors.amount));
    useFocusFirstProblem(
      descriptionInput,
      tries,
      Boolean(errors.description) && !errors.amount
    );
    useEffect(() => preloadBanana("loving-it"), []);

    const setAmount = (next: string) => form.setFieldValue("amount", next);

    return (
      <div className={typingWords ? undefined : "pb-60"}>
        <BananaSays
          {...bananaFor(description, amount)}
          // On a very short phone the number pad needs the room.
          className="mx-4 mb-1 justify-center [@media(max-height:639px)]:hidden"
        />
        <Section>
          <SectionContent>
            <Cell render={<label />}>
              <Textarea
                ref={descriptionInput}
                rows={description.length > 30 ? 2 : 1}
                className="text-center"
                aria-label="Description"
                aria-invalid={Boolean(errors.description)}
                aria-describedby={
                  errors.description ? descriptionError : undefined
                }
                placeholder="e.g. Supper at Paradise Biryani"
                maxLength={DESCRIPTION_MAX}
                value={description}
                enterKeyHint="next"
                onKeyDown={(event) => {
                  // Not while a word is being put together, as in Japanese.
                  if (event.key !== "Enter" || event.nativeEvent.isComposing)
                    return;
                  event.preventDefault();
                  amountInput.current?.focus();
                }}
                onFocus={() => setTypingWords(true)}
                onChange={(event) =>
                  form.setFieldValue("description", event.target.value)
                }
              />
            </Cell>
            <Separator className="mx-4" />
            <AmountInput
              ref={amountInput}
              autoFocus
              // The number pad types here. A keyboard on a desk still works.
              inputMode="none"
              aria-label="Amount"
              aria-invalid={Boolean(errors.amount)}
              aria-describedby={errors.amount ? amountError : undefined}
              onFocus={() => setTypingWords(false)}
              value={amount}
              currency=""
              onValueChange={setAmount}
              className="gap-0 pb-1 pt-3"
            />
            <div className="flex justify-center pb-4">
              <Button
                size="sm"
                variant="secondary"
                aria-label={`Currency: ${currency}`}
                onClick={() => setPickingCurrency(true)}
              >
                {currency}
                <ChevronDown className="size-4" />
              </Button>
            </div>
            {amount && currency !== baseCurrency && (
              <ConvertedAmountCell
                amount={amount}
                currency={currency}
                baseCurrency={baseCurrency}
                onApply={(converted) => {
                  setAmount(converted);
                  form.setFieldValue("currency", baseCurrency);
                }}
              />
            )}
          </SectionContent>
          <FormErrors id={amountError} list={[errors.amount]} />
          <FormErrors id={descriptionError} list={[errors.description]} />
        </Section>
        <CategorySection
          chatId={chatId}
          categoryId={categoryId}
          onPick={(id) => {
            form.setFieldValue("categoryId", id);
          }}
          pickerOpen={categoryPickerOpen}
          onPickerOpenChange={onCategoryPickerOpenChange}
        />
        <Section>
          <SectionContent>
            <DateCell
              icon={
                <IconTile color="red">
                  <Calendar />
                </IconTile>
              }
              label="Transaction Date"
              value={date}
              max={formatDateKey(new Date())}
              empty="Select date"
              onChange={(next) => form.setFieldValue("date", next)}
            />
            <RepeatAndEndDateSection
              value={recurrence}
              startDate={date}
              onChange={({ preset, ...rest }) =>
                form.setFieldValue(
                  "recurrence",
                  preset === "NONE" ? { preset } : { preset, ...rest }
                )
              }
            />
          </SectionContent>
          <FormErrors list={[errors.date, errors.recurrence]} />
        </Section>
        <CurrencyDrawer
          open={pickingCurrency}
          onOpenChange={setPickingCurrency}
          selectedCurrency={currency}
          onCurrencySelect={(next) => form.setFieldValue("currency", next)}
          userId={userId}
          chatId={chatId}
          featuredCurrencies={[baseCurrency]}
        />
        {!typingWords && (
          <div className="bg-background fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(12px,env(safe-area-inset-bottom))] pt-2 shadow-[0_-0.5px_0_var(--border)]">
            <NumberPad
              className="mx-auto max-w-[608px]"
              value={amount}
              onValueChange={setAmount}
              onPress={() => hapticFeedback.impactOccurred.ifAvailable("light")}
            />
          </div>
        )}
      </div>
    );
  },
});

export default NewExpenseStep;
