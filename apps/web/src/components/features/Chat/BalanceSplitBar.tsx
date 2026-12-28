import { Skeleton } from "@repo/ui/components/skeleton";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import { sumDecimals } from "@/utils/financial";
import { balanceTone } from "./BalanceAmount";

export interface BalanceTotals {
  owe: number;
  owed: number;
  net: number;
}

/** Split per-counterparty nets into what the user owes vs is owed. */
export const computeBalanceTotals = (nets: number[]): BalanceTotals => {
  const owe = sumDecimals(nets.filter((n) => n < 0)).abs();
  const owed = sumDecimals(nets.filter((n) => n > 0));
  return {
    owe: owe.toNumber(),
    owed: owed.toNumber(),
    net: owed.minus(owe).toNumber(),
  };
};

const amountFormatter = new Intl.NumberFormat("en", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const formatAmount = (n: number) => amountFormatter.format(Math.abs(n));
const formatSigned = (n: number) => {
  const abs = formatAmount(n);
  // Sub-cent dust rounds to 0.00; don't sign it.
  if (abs === formatAmount(0)) return abs;
  return `${n > 0 ? "+" : "−"}${abs}`;
};

interface BalanceSplitBarProps {
  nets: number[];
  currency: string;
  isLoading?: boolean;
}

const BalanceSplitBar = ({
  nets,
  currency,
  isLoading = false,
}: BalanceSplitBarProps) => {
  const { owe, owed, net } = computeBalanceTotals(nets);

  return (
    <div
      className="bg-card rounded-card mx-(--page-x) mb-5 flex items-center gap-4 px-4 py-3"
      data-testid="balance-split-bar"
    >
      <div className="flex min-w-0 flex-col">
        <span className="text-caption text-muted-foreground font-semibold">
          {currency}
        </span>
        {isLoading ? (
          <Skeleton className="h-7 w-24" />
        ) : (
          <span
            className={cn(
              "text-[24px] font-bold tabular-nums leading-tight",
              balanceTone(net)
            )}
            data-testid="balance-net"
          >
            {formatSigned(net)}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-[7px]">
        <SplitBar
          aria-label={`You owe ${formatAmount(owe)}, you are owed ${formatAmount(owed)}`}
          segments={[
            { value: owe, tone: "destructive" },
            { value: owed, tone: "success" },
          ]}
        />
        <div className="text-caption flex justify-between font-semibold tabular-nums">
          <span className={balanceTone(-owe)} data-testid="balance-owe">
            {owe > 0 ? `−${formatAmount(owe)}` : formatAmount(0)}
          </span>
          <span className={balanceTone(owed)} data-testid="balance-owed">
            {owed > 0 ? `+${formatAmount(owed)}` : formatAmount(0)}
          </span>
        </div>
      </div>
    </div>
  );
};

export default BalanceSplitBar;
