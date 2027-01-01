import type { ReactNode } from "react";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { Settings } from "lucide-react";
import { Section } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { sumDecimals } from "@/utils/financial";
import { balanceTone } from "../Chat/BalanceAmount";
import SnapshotsLink from "../Snapshot/SnapshotsLink";
import CardShape, { isGlass, useLook, useRollingNet } from "./CardShape";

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
  settingsLabel: string;
  onSettings: () => void;
  /** Faces of the people in the group, next to the gear. */
  faces?: ReactNode;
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
  faces,
}: SummaryCardProps) => {
  const { owe, owed, net } = totals ?? { owe: 0, owed: 0, net: 0 };
  const user = useSignal(initData.user);
  const isClear = isGlass(useLook());
  const shownNet = useRollingNet(totals?.net) ?? 0;
  const isSettled =
    formatAmount(owe) === "0.00" && formatAmount(owed) === "0.00";

  return (
    <Section data-group-card className="relative mb-3">
      <CardShape
        name={chatId > 0 ? (user?.firstName ?? "You") : title}
        photoUrl={chatId > 0 ? user?.photoUrl : getChatPhotoUrl(chatId)}
      />
      <div
        className="rounded-card relative px-4 pb-3.5 pt-3 tabular-nums"
        aria-busy={!totals && !hasError}
      >
        <div className="flex min-h-8 items-center justify-between gap-3">
          <h1 className="text-heading line-clamp-2 min-w-0 font-bold">
            {title}
          </h1>
          <span
            className={cn(
              "ml-auto flex flex-none gap-2",
              isClear ? "*:bg-card/60" : "*:bg-background"
            )}
          >
            <SnapshotsLink chatId={chatId} isSmall={chatId < 0} />
            <button
              type="button"
              aria-label={settingsLabel}
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                onSettings();
              }}
              className="bg-card text-muted-foreground relative flex h-8 flex-none items-center gap-1.5 rounded-full px-2 before:absolute before:-inset-2 active:opacity-60"
            >
              {faces}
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
                      // Stronger on glass, where light shines through.
                      isClear && shownNet < 0
                        ? "text-[color-mix(in_oklab,var(--destructive),var(--foreground)_14%)]"
                        : isClear && shownNet > 0
                          ? "text-[color-mix(in_oklab,var(--success),var(--foreground)_22%)]"
                          : balanceTone(shownNet)
                    )}
                    data-testid="balance-net"
                  >
                    {formatSigned(shownNet)}
                  </span>
                  <span
                    className={cn(
                      "text-callout font-semibold",
                      isClear ? "text-foreground/60" : "text-muted-foreground"
                    )}
                  >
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
            <div
              className={cn(
                "text-footnote min-h-lh mt-2 flex justify-between gap-3",
                isClear ? "text-foreground/65" : "text-muted-foreground"
              )}
            >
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
