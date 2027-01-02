import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Settings } from "lucide-react";
import { Section } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@repo/ui/lib/utils";
import { sumDecimals } from "@/utils/financial";
import { balanceTone } from "../Chat/BalanceAmount";
import SnapshotsLink, { SnapshotsPreview } from "../Snapshot/SnapshotsLink";
import Amounts, { RollingAmount } from "./OpenAmounts";
import CardShape from "./CardShape";
import { ME } from "./deck";
import SpacePicture from "./SpacePicture";
import { getPicturesSlot, showAllGroups } from "./topBar";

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

/** What the bar has no room for is gone before the rest arrives there. */
const FADES = "calc(1 - 7 * var(--slim, 0))";

/** Before the pictures beside the bar get to it. */
const FOLDS = "calc(1 - 1.5 * var(--fold, 0) * var(--slim, 0))";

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
  /** For when the card is a bar, and the strip of pictures is gone. */
  picture?: { name: string; photoUrl?: string };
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
  picture,
  preview,
}: SummaryCardProps) => {
  /** How big the name is in the bar, next to how big it is in the card. */
  const nameScale = title.length > 14 ? 0.82 : 0.64;
  const { owe, owed, net } = totals ?? { owe: 0, owed: 0, net: 0 };
  const space = preview?.space ?? (chatId > 0 ? ME : chatId);
  const isBig = net > 99999.99 || net < -99999.99;
  const isSettled =
    formatAmount(owe) === "0.00" && formatAmount(owed) === "0.00";

  return (
    <Section
      className={cn(
        "relative mb-3 [--green:var(--success)] [--red:var(--destructive)]",
        // The picture above it belongs to it, so it has none of its own.
        getPicturesSlot() && "[--beside:2px]"
      )}
    >
      <div className="group-data-docked/deck:invisible contents">
        <CardShape space={space} slot={preview?.slot} />
      </div>
      <div
        // Stronger colours on glass, because light shines through it.
        className="rounded-card group-data-fold/deck:[clip-path:inset(0_calc((var(--less,0px)_+_var(--folded,0px))_*_var(--slim,0))_0_0)] relative px-4 pb-3.5 pt-3 tabular-nums [--destructive:color-mix(in_oklab,var(--red),var(--foreground)_22%)] [--muted-foreground:color-mix(in_srgb,var(--foreground)_66%,transparent)] [--success:color-mix(in_oklab,var(--green),var(--foreground)_30%)] dark:[--destructive:color-mix(in_oklab,var(--red),white_10%)] dark:[--success:var(--green)]"
        aria-busy={!totals && !hasError}
      >
        {picture && !getPicturesSlot() && (
          <button
            type="button"
            aria-label="Choose another group"
            onClick={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              showAllGroups();
            }}
            className="group-data-slim/deck:pointer-events-auto pointer-events-none absolute left-2 top-2 z-10 rounded-full active:opacity-70"
            style={{
              opacity: "calc(2 * var(--slim, 0) - 1)",
              scale: "calc(0.6 + 0.4 * var(--slim, 0))",
            }}
          >
            <SpacePicture {...picture} size={32} />
          </button>
        )}
        <div
          className="flex min-h-8 items-center justify-between gap-3"
          style={{ translate: "0 calc(-4px * var(--slim, 0))" }}
        >
          <h1
            className={cn(
              "wrap-break-word line-clamp-2 min-w-0 font-bold",
              "group-data-slim/deck:line-clamp-1 origin-left",
              // Cut anywhere, to use all of its room.
              getPicturesSlot() && "group-data-slim/deck:break-all",
              // A long one gets two smaller lines.
              title.length > 14
                ? "text-body"
                : "text-heading max-[350px]:text-body"
            )}
            style={{
              opacity: FOLDS,
              // It is drawn smaller than the room that it takes.
              marginRight: getPicturesSlot()
                ? "calc(-40px * var(--slim, 0))"
                : undefined,
              translate:
                "calc(var(--beside, 32px) * var(--slim, 0)) calc(-9px * var(--slim, 0))",
              scale: `calc(1 - ${1 - nameScale} * var(--slim, 0))`,
              maxWidth: `calc(100% * (1 - var(--slim, 0)) + var(--name, 0px) / ${nameScale} * var(--slim, 0))`,
            }}
          >
            {title}
          </h1>
          <span
            className="*:bg-card/55 ml-auto flex flex-none gap-2"
            style={{
              opacity: FOLDS,
              gap: "calc(8px - 6px * var(--slim, 0))",
              translate: "calc((9px - var(--less, 0px)) * var(--slim, 0))",
            }}
          >
            <span
              className="contents"
              // With a whole row for the bar, the word stays.
              style={
                getPicturesSlot()
                  ? ({ "--slim": 0 } as React.CSSProperties)
                  : undefined
              }
            >
              {preview ? (
                <SnapshotsPreview />
              ) : (
                <SnapshotsLink chatId={chatId} />
              )}
            </span>
            <button
              type="button"
              aria-label={settingsLabel}
              data-tour="settings"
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
          <p
            className="text-callout text-muted-foreground py-3"
            style={{ opacity: FADES }}
          >
            Could not load your total. Please try again later.
          </p>
        ) : (
          <Amounts
            space={space}
            isPreview={!!preview}
            isReady={totals !== undefined}
          >
            <div
              className="mt-1 flex h-[52px] origin-left items-baseline gap-2"
              style={{
                opacity: FOLDS,
                translate:
                  "calc(var(--beside, 32px) * var(--slim, 0)) calc(-41px * var(--slim, 0))",
                scale: `calc(1 - ${isBig ? 0.6 : 0.69} * var(--slim, 0))`,
              }}
            >
              {totals ? (
                <>
                  <RollingAmount
                    text={formatSigned(net)}
                    className={cn(
                      "text-[46px] font-bold leading-[52px] tracking-tight",
                      isBig ? "text-[32px] leading-[52px]" : "",
                      balanceTone(net)
                    )}
                  />
                  <span
                    className="text-callout text-muted-foreground font-semibold"
                    style={{ opacity: "calc(1 - 3 * var(--slim, 0))" }}
                  >
                    {currency}
                  </span>
                </>
              ) : (
                <Skeleton className="h-9 w-40 self-center" />
              )}
            </div>
            <div style={{ opacity: FADES }}>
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
            </div>
          </Amounts>
        )}
      </div>
    </Section>
  );
};

export default SummaryCard;
