import type { ReactNode } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import {
  formatCurrencyWithCode,
  getBalanceType,
  sumDecimals,
} from "@/utils/financial";

export interface BalanceTotals {
  owe: number;
  owed: number;
  net: number;
}

/**
 * Split nets into what the user owes vs is owed. Both are rounded to cents
 * before the net, so the three numbers on screen always add up.
 */
export const computeBalanceTotals = (nets: number[]): BalanceTotals => {
  const owe = sumDecimals(nets.filter((n) => n < 0))
    .abs()
    .toDecimalPlaces(2);
  const owed = sumDecimals(nets.filter((n) => n > 0)).toDecimalPlaces(2);
  return {
    owe: owe.toNumber(),
    owed: owed.toNumber(),
    net: owed.minus(owe).toNumber(),
  };
};

const HEADLINES = {
  positive: "You’re owed overall",
  negative: "You owe overall",
  zero: "You’re even",
};

/** A long amount gets a smaller size, so it stays on one line. */
const LONG_AMOUNT = 12;

/** The digits large, the currency and the cents small. */
const HeroAmount = ({
  amount,
  currency,
}: {
  amount: number;
  currency: string;
}) => {
  const text = formatCurrencyWithCode(amount, currency);
  const [, before = "", whole = text, cents = ""] =
    /^([^\d]*)([\d,]+)(.*)$/.exec(text) ?? [];
  const long = text.length > LONG_AMOUNT;
  const small = long ? "text-body" : "text-heading";
  return (
    <span
      data-testid="balance-net"
      className={cn(
        "whitespace-nowrap font-bold tabular-nums tracking-tight",
        long ? "text-title" : "text-hero"
      )}
    >
      <span className={cn(small, "font-semibold")}>{before}</span>
      {whole}
      <span className={cn(small, "font-semibold")}>{cents}</span>
    </span>
  );
};

/** Under its end of the bar. */
const Legend = ({
  dot,
  label,
  className,
  children,
}: {
  dot: string;
  label: string;
  className?: string;
  children: ReactNode;
}) => (
  <span className={cn("flex min-w-0 flex-col", className)}>
    <span className="text-muted-foreground flex items-center gap-1.5">
      <span aria-hidden className={cn("size-2 rounded-full", dot)} />
      {label}
    </span>
    <span className="text-callout flex h-5 items-center font-semibold tabular-nums">
      {children}
    </span>
  </span>
);

interface BalanceSummaryProps {
  /** In `currency`, negative for what the user owes. */
  nets: number[];
  currency: string;
  isLoading?: boolean;
  /** Some amounts were in another currency. */
  converted?: boolean;
  /** The balances or a rate did not load. A partial total would be wrong. */
  unavailable?: boolean;
}

/** Where the user stands, at the top of the group and the personal page. */
const BalanceSummary = ({
  nets,
  currency,
  isLoading = false,
  converted = false,
  unavailable = false,
}: BalanceSummaryProps) => {
  const { owe, owed, net } = computeBalanceTotals(nets);
  const format = (amount: number) => formatCurrencyWithCode(amount, currency);

  if (unavailable)
    return (
      <p className="text-callout text-muted-foreground px-4 pb-4 pt-1">
        Your total isn’t available right now.
      </p>
    );

  return (
    <div
      className="flex flex-col px-4 pb-4 pt-1"
      data-testid="balance-summary"
      aria-busy={isLoading}
    >
      {isLoading ? (
        <>
          <Skeleton className="my-[3px] h-3.5 w-32" />
          <Skeleton className="my-1.5 h-[38px] w-44" />
        </>
      ) : (
        <>
          <span className="text-callout text-muted-foreground">
            {owe === 0 && owed === 0
              ? "Your balance"
              : HEADLINES[getBalanceType(net)]}
            {converted && ", at today’s rates"}
          </span>
          <HeroAmount amount={net} currency={currency} />
        </>
      )}
      <SplitBar
        className="mb-2.5 mt-2"
        aria-label={`You owe ${format(owe)}, you are owed ${format(owed)}`}
        segments={[
          { value: owe, tone: "destructive" },
          { value: owed, tone: "success" },
        ]}
      />
      <div className="text-footnote flex justify-between gap-3">
        <Legend dot="bg-destructive" label="You owe">
          {isLoading ? <Skeleton className="w-14" /> : format(owe)}
        </Legend>
        <Legend dot="bg-success" label="Owed to you" className="items-end">
          {isLoading ? <Skeleton className="w-14" /> : format(owed)}
        </Legend>
      </div>
    </div>
  );
};

export default BalanceSummary;
