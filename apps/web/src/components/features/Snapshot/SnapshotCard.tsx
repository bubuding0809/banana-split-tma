import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ChevronRight } from "lucide-react";
import { useEffect } from "react";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@/utils/cn";
import { formatSnapshotDateRange } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import BananaPeek from "../Moments/BananaPeek";
import { setRowMoment, useRowMoment } from "../Moments/rowMoment";
import { useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";
import CategoryBar from "./CategoryBar";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import type { SnapshotItem } from "./pendingSnapshots";
import { countExpenses } from "./SnapshotParts";

/** Until Banana is gone again. */
const DEVELOPS_MS = 1700;

const dateRangeOf = (expenses: SnapshotItem["expenses"]) => {
  if (expenses.length === 0) return "No expenses";
  const times = expenses.map(({ date }) => new Date(date).getTime());
  return formatSnapshotDateRange(
    new Date(Math.min(...times)),
    new Date(Math.max(...times))
  );
};

interface SnapshotCardProps {
  snapshot: SnapshotItem;
  onOpen: () => void;
}

/** A snapshot at a glance. One that was just taken develops like a photo. */
const SnapshotCard = ({ snapshot, onOpen }: SnapshotCardProps) => {
  const { status, aggregations } = useSnapshotAggregations(snapshot.id);
  const saveState = useSaveState(snapshot.id);
  const moment = useRowMoment();
  const leaves = moment?.kind === "deleted" && moment.id === snapshot.id;
  const develops =
    moment?.kind === "new" && moment.id === snapshot.id && status !== "pending";

  useEffect(() => {
    if (!develops) return;
    const timer = setTimeout(() => setRowMoment(undefined), DEVELOPS_MS);
    return () => clearTimeout(timer);
  }, [develops]);

  const top = aggregations?.byCategory.slice(0, 3) ?? [];
  return (
    <div
      inert={leaves}
      className={cn(
        "mx-(--page-x) rounded-card relative mb-3",
        leaves && "animate-toss motion-reduce:animate-toss-calm"
      )}
    >
      {develops && (
        <BananaPeek name="sparkly-eyes" className="bottom-full right-6" />
      )}
      <button
        type="button"
        data-ripple-target=""
        aria-busy={status === "pending"}
        onClick={() => {
          hapticFeedback.selectionChanged.ifAvailable();
          onOpen();
        }}
        className={cn(
          "bg-card rounded-card focus-visible:ring-primary/60 android:active:scale-100 block w-full cursor-pointer p-4 text-left outline-none transition-transform duration-150 focus-visible:ring-[3px] active:scale-[0.98]",
          develops
            ? "motion-safe:animate-develop"
            : saveState === "saved" && "animate-settle",
          // The first line stays clear, because it says that it is saving.
          saveState && "*:transition-opacity *:duration-300",
          saveState === "saving" && "*:not-first:opacity-50"
        )}
      >
        <span className="flex items-center gap-2">
          <span className="text-body min-w-0 flex-1 truncate font-semibold">
            {snapshot.title}
          </span>
          {saveState ? (
            <SaveBadge state={saveState} className="static flex-none" />
          ) : (
            <ChevronRight
              aria-hidden
              className="text-chevron android:hidden size-5 flex-none"
            />
          )}
        </span>
        <span className="text-callout text-muted-foreground block">
          {dateRangeOf(snapshot.expenses)} ·{" "}
          {countExpenses(snapshot.expenses.length)}
        </span>
        {aggregations ? (
          <>
            <span className="mt-3 flex flex-wrap items-baseline gap-x-2">
              <span className="text-heading font-semibold tabular-nums">
                {formatCurrencyWithCode(
                  aggregations.userShareInBase,
                  aggregations.baseCurrency
                )}
              </span>{" "}
              <span className="text-callout text-muted-foreground">
                your share
              </span>
            </span>
            <CategoryBar
              categories={aggregations.byCategory}
              className="mt-2.5"
            />
            {top.length > 0 && (
              <span className="text-footnote text-muted-foreground mt-2.5 flex gap-3 tabular-nums">
                {top.map(({ key, emoji, totalInBase }) => (
                  <span key={key}>
                    {emoji}{" "}
                    {Math.round(
                      (totalInBase / aggregations.userShareInBase) * 100
                    )}
                    %
                  </span>
                ))}
              </span>
            )}
          </>
        ) : status === "error" ? (
          <span className="text-callout text-muted-foreground mt-3 block">
            Could not add it up. Open it to try again.
          </span>
        ) : (
          <>
            <Skeleton className="mt-4 h-5 w-32" />
            <Skeleton className="mt-3.5 h-2.5 w-full" />
            <Skeleton className="mt-3 h-4 w-28" />
          </>
        )}
      </button>
    </div>
  );
};

export default SnapshotCard;
