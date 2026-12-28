import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useMemo } from "react";
import type { RouterOutputs } from "@dko/trpc";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useChatCategories } from "@/hooks/useChatCategories";
import { formatCurrencyWithCode, toDecimal } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import CategoryBar from "./CategoryBar";

type Expense = RouterOutputs["expense"]["getExpenseByChat"][number];

interface PickedTotalProps {
  chatId: number;
  expenses: Expense[];
  picked: ReadonlySet<string>;
  /** Instead of the count. */
  problem?: string;
}

/** What the ticked expenses cost the user, while they tick. */
const PickedTotal = ({
  chatId,
  expenses,
  picked,
  problem,
}: PickedTotalProps) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { resolve } = useChatCategories(chatId);
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const baseCurrency = chat?.baseCurrency ?? "SGD";
  const foreign = useMemo(
    () =>
      [...new Set(expenses.map(({ currency }) => currency))]
        .filter((currency) => currency !== baseCurrency)
        .sort(),
    [expenses, baseCurrency]
  );
  const ratesQuery = trpc.currency.getMultipleRates.useQuery(
    { baseCurrency, targetCurrencies: foreign },
    { enabled: Boolean(chat) && foreign.length > 0 }
  );
  const rates = ratesQuery.data?.rates;
  const ready = Boolean(chat) && (foreign.length === 0 || Boolean(rates));

  const categories = useMemo(() => {
    const totals = new Map<string, { title: string; totalInBase: number }>();
    for (const { id, categoryId, currency, shares } of expenses) {
      const share = shares.find((s) => s.userId === userId)?.amount;
      if (!share || !picked.has(id)) continue;
      const category = resolve(categoryId);
      const key = category?.id ?? "none";
      const rate =
        currency === baseCurrency ? 1 : (rates?.[currency]?.rate ?? 1);
      totals.set(key, {
        title: category?.title ?? "Uncategorized",
        totalInBase: toDecimal(share)
          .div(rate)
          .plus(totals.get(key)?.totalInBase ?? 0)
          .toNumber(),
      });
    }
    return [...totals.values()].sort((a, b) => b.totalInBase - a.totalInBase);
  }, [expenses, picked, userId, resolve, rates, baseCurrency]);
  const total = categories.reduce(
    (sum, { totalInBase }) => sum.plus(totalInBase),
    toDecimal(0)
  );

  return (
    // Sticks below Telegram's own buttons, and hides the rows under it.
    <div className="bg-background after:from-background after:bg-linear-to-b px-(--page-x) sticky top-[calc(var(--inset-top,0px)-16px)] z-20 mb-2 pt-4 after:pointer-events-none after:absolute after:inset-x-0 after:top-full after:h-3 after:to-transparent">
      <div className="bg-card rounded-card px-4 py-3">
        <div className="flex items-baseline justify-between gap-3">
          {ready ? (
            <span className="text-body font-semibold tabular-nums">
              {formatCurrencyWithCode(total.toNumber(), baseCurrency)}{" "}
              <span className="text-callout text-muted-foreground font-normal">
                your share
              </span>
            </span>
          ) : ratesQuery.isError ? (
            <span className="text-callout text-muted-foreground">
              No exchange rates right now
            </span>
          ) : (
            <Skeleton className="h-5 w-32" />
          )}
          {problem ? (
            <span role="alert" className="text-callout text-destructive">
              {problem}
            </span>
          ) : (
            <span className="text-callout text-muted-foreground flex-none tabular-nums">
              {picked.size} of {expenses.length}
            </span>
          )}
        </div>
        <CategoryBar
          categories={ready ? categories : []}
          className="mt-2.5 [&>span]:transition-[flex-grow] [&>span]:duration-300"
        />
      </div>
    </div>
  );
};

export default PickedTotal;
