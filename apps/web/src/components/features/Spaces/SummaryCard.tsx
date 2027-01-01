import { useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Settings } from "lucide-react";
import { Section } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import { sumDecimals } from "@/utils/financial";
import { balanceTone } from "../Chat/BalanceAmount";
import SnapshotsLink, { SnapshotsPreview } from "../Snapshot/SnapshotsLink";
import CardShape, { useRollingNet } from "./CardShape";
import { ME, wasSwipedIn } from "./deck";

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

interface SummaryCardProps {
  /** Of you, or of the group. For the snapshots. */
  chatId: number;
  title: string;
  /** Missing while they load. */
  totals?: BalanceTotals;
  currency: string;
  hasError?: boolean;
  settingsLabel?: string;
  onSettings?: () => void;
  /** For the card of another page beside this one: only how it looks. */
  preview?: {
    /** The page it is on. */
    space: number;
    slot: number;
  };
}

/** What is open, with the way to the settings and the snapshots. */
const SummaryCard = ({
  chatId,
  title,
  totals,
  currency,
  hasError = false,
  settingsLabel,
  onSettings,
  preview,
}: SummaryCardProps) => {
  const { owe, owed, net } = totals ?? { owe: 0, owed: 0, net: 0 };
  const space = preview?.space ?? (chatId > 0 ? ME : chatId);
  const [wasSeen] = useState(() => wasSwipedIn(space));
  const shownNet =
    useRollingNet(totals?.net, { isPreview: !!preview, wasSeen }) ?? 0;
  const isSettled =
    formatAmount(owe) === "0.00" && formatAmount(owed) === "0.00";

  return (
    <Section className="relative mb-3 [--green:var(--success)] [--red:var(--destructive)]">
      <CardShape space={space} slot={preview?.slot} />
      <div
        // Stronger colours on glass, because light shines through it.
        className="rounded-card relative px-4 pb-3.5 pt-3 tabular-nums [--destructive:color-mix(in_oklab,var(--red),var(--foreground)_22%)] [--muted-foreground:color-mix(in_srgb,var(--foreground)_66%,transparent)] [--success:color-mix(in_oklab,var(--green),var(--foreground)_30%)] dark:[--destructive:color-mix(in_oklab,var(--red),white_10%)] dark:[--success:var(--green)]"
        aria-busy={!totals && !hasError}
      >
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h1
            className={cn(
              "wrap-break-word line-clamp-2 min-w-0 font-bold",
              // A long one gets two smaller lines.
              title.length > 14
                ? "text-body"
                : "text-heading max-[350px]:text-body"
            )}
          >
            {title}
          </h1>
          <span className="*:bg-card/55 ml-auto flex flex-none gap-2">
            {preview ? <SnapshotsPreview /> : <SnapshotsLink chatId={chatId} />}
            <button
              type="button"
              aria-label={settingsLabel}
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                onSettings?.();
              }}
              className="bg-card text-muted-foreground relative grid size-8 flex-none place-items-center rounded-full before:absolute before:-inset-2 active:opacity-60"
            >
              <Settings className="size-[18px]" />
            </button>
          </span>
        </div>
        {hasError ? (
          <p className="text-callout text-muted-foreground py-3">
            Could not load your total. Please try again later.
          </p>
        ) : (
          <>
            <div className="mt-1 flex h-[52px] items-baseline gap-2">
              {totals ? (
                <>
                  <span
                    className={cn(
                      "text-[46px] font-bold leading-[52px] tracking-tight",
                      net > 99999.99 || net < -99999.99
                        ? "text-[32px] leading-[52px]"
                        : "",
                      balanceTone(shownNet)
                    )}
                    data-testid="balance-net"
                  >
                    {formatSigned(shownNet)}
                  </span>
                  <span className="text-callout text-muted-foreground font-semibold">
                    {currency}
                  </span>
                </>
              ) : (
                <Skeleton className="h-9 w-40 self-center" />
              )}
            </div>
            <SplitBar
              className="mt-2.5 h-2.5"
              aria-label={`You owe ${formatAmount(owe)}, you are owed ${formatAmount(owed)}`}
              segments={[
                { value: owe, tone: "destructive" },
                { value: owed, tone: "success" },
              ]}
            />
            <div className="text-footnote text-muted-foreground min-h-lh mt-2 flex justify-between gap-3">
              {totals && isSettled ? (
                <span>🔥 All settled</span>
              ) : (
                <>
                  <span>
                    {owe > 0 && (
                      <>
                        You owe{" "}
                        <b
                          className="text-destructive font-semibold"
                          data-testid="balance-owe"
                        >
                          {formatAmount(owe)}
                        </b>
                      </>
                    )}
                  </span>
                  <span>
                    {owed > 0 && (
                      <>
                        Owed to you{" "}
                        <b
                          className="text-success font-semibold"
                          data-testid="balance-owed"
                        >
                          {formatAmount(owed)}
                        </b>
                      </>
                    )}
                  </span>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </Section>
  );
};

export default SummaryCard;
