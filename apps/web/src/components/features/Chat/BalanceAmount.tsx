import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { formatCurrencyWithCode, getBalanceType } from "@/utils/financial";

const TONES = {
  positive: "text-success",
  negative: "text-destructive",
  zero: "text-muted-foreground",
};

/** Green for money to receive, red for money to pay. */
export const balanceTone = (amount: number) => TONES[getBalanceType(amount)];

interface BalanceAmountProps {
  amount: number;
  currency: string;
  baseCurrency: string;
  /** In the base currency. Shown only when `currency` is another one. */
  converted?: number;
  converting?: boolean;
  flag?: string;
}

const BalanceAmount = ({
  amount,
  currency,
  baseCurrency,
  converted,
  converting = false,
  flag,
}: BalanceAmountProps) => (
  <span className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
    {flag && <span>{flag}</span>}
    <span data-amount className={cn("font-medium", balanceTone(amount))}>
      {formatCurrencyWithCode(amount, currency)}
    </span>
    {currency !== baseCurrency &&
      (converting ? (
        <Skeleton className="h-3.5 w-16" />
      ) : (
        converted !== undefined && (
          <span className="text-footnote text-muted-foreground">
            or {formatCurrencyWithCode(converted, baseCurrency)}
          </span>
        )
      ))}
  </span>
);

export default BalanceAmount;
