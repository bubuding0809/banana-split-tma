import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ChevronUp } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Cell,
  CellAction,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import { Section, SectionContent } from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { formatDateKey, formatMonthKey } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { useChatExpenses } from "../../Expense/pendingExpenses";
import CategoryFilterStrip from "../CategoryFilterStrip";
import {
  type CategoryAggregate,
  useCategoryAggregation,
} from "./useCategoryAggregation";

interface CategoryAggregationTickerProps {
  /** It stays on the page when hidden, so that it can move both ways. */
  isShown: boolean;
  chatId: number;
  userId: number;
  categoryFilters: string[];
  currencyFilters: string[];
  categories: { id: string; emoji: string; title: string }[];
  /** Shared with the transaction list. */
  pickedMonthKey: string | null;
  onPickedMonthChange: (monthKey: string) => void;
  onCategoryFiltersChange: (ids: string[]) => void;
}

/** What you spent in the month on screen, split by category. */
const CategoryAggregationTicker = ({
  isShown,
  chatId,
  userId,
  categoryFilters,
  currencyFilters,
  categories,
  pickedMonthKey,
  onPickedMonthChange,
  onCategoryFiltersChange,
}: CategoryAggregationTickerProps) => {
  const [open, setOpen] = useState(false);

  // * Queries =====================================================================================
  const enabled = chatId !== 0;
  const { expenses } = useChatExpenses(chatId, { enabled });
  const { data: chatData } = trpc.chat.getChat.useQuery(
    { chatId },
    { enabled }
  );
  const { data: categoriesData } = trpc.category.listByChat.useQuery(
    { chatId },
    { enabled }
  );

  // * Variables ===================================================================================
  const baseCurrency = chatData?.baseCurrency ?? "SGD";
  const categoriesIndex = useMemo(
    () => new Map((categoriesData?.items ?? []).map((c) => [c.id, c])),
    [categoriesData]
  );
  const filteredExpenses = useMemo(
    () =>
      (expenses ?? []).filter(
        ({ currency }) =>
          currencyFilters.length === 0 || currencyFilters.includes(currency)
      ),
    [expenses, currencyFilters]
  );
  const input = {
    expenses: filteredExpenses,
    userId,
    baseCurrency,
    categoriesIndex,
    categoryFilters,
    pickedMonthKey,
  };

  // The first pass only finds which currencies need a rate.
  const { targetCurrencies } = useCategoryAggregation({
    ...input,
    rates: {},
    ratesReady: true,
  });
  const { data: ratesData, status: ratesStatus } =
    trpc.currency.getMultipleRates.useQuery(
      { baseCurrency, targetCurrencies },
      { enabled: targetCurrencies.length > 0 && userId > 0 }
    );
  const { baseTotal, byCategory, ratesReady, empty, monthKey } =
    useCategoryAggregation({
      ...input,
      rates: ratesData?.rates ?? {},
      ratesReady: targetCurrencies.length === 0 || ratesStatus === "success",
    });

  // Ignores the filters. Otherwise a filter without matches would hide
  // the bar, and with it the only way to clear that filter.
  const months = useMemo(
    () =>
      [
        ...new Set(
          (expenses ?? [])
            .filter(({ shares }) => shares.some((s) => s.userId === userId))
            .map(({ date }) => formatDateKey(new Date(date)).slice(0, 7))
        ),
      ]
        .sort()
        .reverse()
        .map((value) => ({ value, label: formatMonthKey(value, "short") })),
    [expenses, userId]
  );
  if (months.length === 0) return null;

  const month =
    months.find(({ value }) => value === (monthKey ?? pickedMonthKey)) ??
    months[0];
  const total = formatCurrencyWithCode(baseTotal, baseCurrency);
  const tone = cn(
    "font-semibold tabular-nums",
    empty ? "text-muted-foreground" : "text-destructive",
    !empty && !ratesReady && "opacity-50"
  );

  return (
    <>
      <FloatingBar
        data-shown={isShown || undefined}
        inert={!isShown}
        // Its width follows from the buttons beside it, see PageActions.
        className={cn(
          "starting:opacity-0 ease-ios motion-reduce:translate-none relative inset-x-0 bottom-0 mx-0 h-12 min-h-0 min-w-0 flex-1 gap-2 overflow-hidden px-4 py-0 transition-[translate,opacity]",
          isShown ? "duration-300" : "translate-y-4 opacity-0 duration-150"
        )}
        render={
          <button
            type="button"
            aria-label={`Spending in ${month.label}: ${total}`}
            onClick={() => {
              hapticFeedback.selectionChanged.ifAvailable();
              setOpen(true);
            }}
          />
        }
      >
        {/* Two lines, so a big total still fits beside the page's buttons. */}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-caption text-muted-foreground truncate font-medium">
            {month.label}
          </span>
          <span className={cn("text-callout -mt-0.5 truncate", tone)}>
            {total}
          </span>
        </span>
        <span className="text-footnote text-muted-foreground flex flex-none items-center gap-[3px] font-medium">
          {categoryFilters.slice(0, 2).map((id) => (
            <span key={id} className="text-body">
              {id === "none" ? "❓" : (categoriesIndex.get(id)?.emoji ?? "🏷️")}
            </span>
          ))}
          {categoryFilters.length > 2 && `+${categoryFilters.length - 2}`}
        </span>
        <ChevronUp className="text-muted-foreground -ml-1 size-[18px] flex-none" />
      </FloatingBar>

      <TelegramDrawer open={open} onOpenChange={setOpen} title={month.label}>
        <DrawerBody>
          <p className={cn("text-hero mb-5 text-center", tone)}>{total}</p>
          <Section>
            <SectionContent>
              <Select
                value={month.value}
                items={months}
                onValueChange={(value) => {
                  if (!value) return;
                  hapticFeedback.selectionChanged.ifAvailable();
                  onPickedMonthChange(value);
                }}
              >
                <Cell render={<SelectTrigger aria-label="Month" />}>
                  <CellContent>
                    <CellTitle>Month</CellTitle>
                  </CellContent>
                  <CellAction>
                    <SelectValue />
                  </CellAction>
                </Cell>
                <SelectContent>
                  {months.map(({ value, label }) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </SectionContent>
          </Section>
          {categories.length > 0 && (
            <CategoryFilterStrip
              categories={categories}
              selectedIds={categoryFilters}
              onChange={onCategoryFiltersChange}
            />
          )}
          <Section>
            <SectionContent>
              {empty ? (
                <p className="text-callout text-muted-foreground p-4 text-center">
                  No expenses in {month.label} match this filter.
                </p>
              ) : (
                byCategory.map((category) => (
                  <CategoryCell
                    key={category.categoryId}
                    category={category}
                    baseCurrency={baseCurrency}
                    converting={!ratesReady && category.needsConversion}
                  />
                ))
              )}
            </SectionContent>
          </Section>
        </DrawerBody>
      </TelegramDrawer>
    </>
  );
};

const CategoryCell = ({
  category: { emoji, title, baseTotal, byCurrency },
  baseCurrency,
  converting,
}: {
  category: CategoryAggregate;
  baseCurrency: string;
  converting: boolean;
}) => {
  const isForeign = (currency: string) => currency !== baseCurrency;
  const showBreakdown =
    byCurrency.length > 1 || byCurrency.some((c) => isForeign(c.currency));

  return (
    <Cell>
      <CellMedia variant="emoji">{emoji}</CellMedia>
      <CellContent>
        <CellTitle className="capitalize">{title}</CellTitle>
      </CellContent>
      <CellAside>
        <span className={cn("text-primary", converting && "opacity-50")}>
          {formatCurrencyWithCode(baseTotal, baseCurrency)}
        </span>
        {showBreakdown &&
          byCurrency.map(({ currency, amount, convertedAmount }) => (
            <span key={currency} className="text-caption text-muted-foreground">
              {formatCurrencyWithCode(amount, currency)}
              {isForeign(currency) &&
                convertedAmount !== null &&
                ` ≈ ${formatCurrencyWithCode(convertedAmount, baseCurrency)}`}
            </span>
          ))}
      </CellAside>
    </Cell>
  );
};

export default CategoryAggregationTicker;
