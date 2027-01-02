import { useVirtualizer } from "@tanstack/react-virtual";
import { isSameDay } from "date-fns";
import {
  memo,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { type ChatCategoryRow, resolveCategory } from "@repo/categories";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { getLook } from "@repo/ui/lib/platform";
import { cn } from "@repo/ui/lib/utils";
import { prefersCalm } from "@repo/wrapped/Banana";
import { Thump } from "@repo/wrapped/Poof";
import type {
  CombinedTransaction,
  GroupedTransactions,
} from "@/types/transaction.types";
import { formatMonthKey } from "@/utils/date";
import BananaPeek from "../Moments/BananaPeek";
import type { RowMoment } from "../Moments/rowMoment";
import ChatExpenseCell from "./ChatExpenseCell";
import ChatSettlementCell from "./ChatSettlementCell";
import ChatTransferCell from "./ChatTransferCell";
import { RowDate } from "./ExpenseRowParts";
import { TransactionRowSkeleton } from "./TransactionRow";

export interface TransactionListRef {
  /** False when the filters hide it. */
  scrollToTransaction: (transactionId: string) => boolean;
  /** Only scrolls when it is out of sight. False when the filters hide it. */
  revealTransaction: (
    transactionId: string,
    behavior?: ScrollBehavior
  ) => boolean;
  /** Scrolls to the heading of a month. False when the filters hide it. */
  scrollToMonth: (monthKey: string) => boolean;
}

type ListItem =
  | { type: "loading" | "empty" | "end"; key: string }
  | { type: "header"; key: string; monthKey: string }
  | {
      type: "transaction";
      key: string;
      monthKey: string;
      transaction: CombinedTransaction;
      first: boolean;
      last: boolean;
    };

/** The rows of a month with its heading, or those of one day. */
interface Stretch {
  from: number;
  /** The first item after it. */
  to: number;
  monthKey: string;
  /** Left out for a month. */
  day?: Date;
}

/** Above the first month. */
const PADDING = 12;
/** What the month has above it, once it stays at the top. */
const MONTH_GAP = 8;
/** How much the month covers there. */
const MONTH_HEIGHT = 39;
/** The day stays right below that. Its own space above goes under the month. */
const DAY_TOP = MONTH_HEIGHT - 6;
/** What the spending bar and a snackbar cover at the bottom of the screen. */
const COVERED = 140;
/** First guesses. Every row is measured once it is on the page. */
const sizes = (rowHeight: number): Record<ListItem["type"], number> => ({
  loading: 6 * rowHeight,
  empty: 240,
  header: 31,
  transaction: rowHeight,
  end: 120,
});
/** The row height is also in TransactionRowSkeleton and `make-room`. */
const SIZES = { ios: sizes(66), android: sizes(65) };

interface TransactionListProps {
  ref?: Ref<TransactionListRef>;
  chatId: number;
  loading: boolean;
  groupedTransactions: GroupedTransactions;
  sortedKeys: string[];
  sortBy: "date" | "createdAt";
  chatRows: ChatCategoryRow[];
  selectedId?: string;
  flashIds: string[];
  /** What just happened to one of them. Its row shows it. */
  moment?: RowMoment;
  empty: ReactNode;
  onOpen: (transaction: CombinedTransaction) => void;
  onVisibleMonthChange?: (monthKey: string) => void;
}

const TransactionList = ({
  ref,
  chatId,
  loading,
  groupedTransactions,
  sortedKeys,
  sortBy,
  chatRows,
  selectedId,
  flashIds,
  moment,
  empty,
  onOpen,
  onVisibleMonthChange,
}: TransactionListProps) => {
  const parentRef = useRef<HTMLDivElement>(null);

  const items = useMemo((): ListItem[] => {
    if (loading) return [{ type: "loading", key: "loading" }];
    if (sortedKeys.length === 0) return [{ type: "empty", key: "empty" }];
    return [
      ...sortedKeys.flatMap((monthKey): ListItem[] => {
        const transactions = groupedTransactions[monthKey];
        return [
          { type: "header", key: `header-${monthKey}`, monthKey },
          ...transactions.map((transaction, index) => ({
            type: "transaction" as const,
            key: `transaction-${transaction.type}-${transaction.id}`,
            monthKey,
            transaction,
            first: index === 0,
            last: index === transactions.length - 1,
          })),
        ];
      }),
      { type: "end", key: "end" },
    ];
  }, [loading, sortedKeys, groupedTransactions]);

  const stretches = useMemo(() => {
    const all: Stretch[] = [];
    let month: Stretch | undefined;
    let day: Stretch | undefined;
    items.forEach((item, index) => {
      if (item.type === "header") {
        day = undefined;
        month = { from: index, to: index + 1, monthKey: item.monthKey };
        all.push(month);
      }
      if (item.type !== "transaction") return;
      if (month) month.to = index + 1;
      const date = new Date(item.transaction[sortBy]);
      if (!day?.day || !isSameDay(day.day, date)) {
        day = { from: index, to: index, monthKey: item.monthKey, day: date };
        all.push(day);
      }
      day.to = index + 1;
    });
    return all;
  }, [items, sortBy]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) =>
      SIZES[getLook()][items[index]?.type ?? "transaction"],
    overscan: 5,
    paddingStart: PADDING,
    getItemKey: (index) => items[index]?.key ?? index,
    // React 19 warns about flushSync when the scroll observer reports during a
    // commit, which happens when the spending bar scrolls the list.
    useFlushSync: false,
  });

  useImperativeHandle(ref, () => {
    const scrollTo = (index: number, align: "start" | "center") => {
      if (index === -1) return false;
      virtualizer.scrollToIndex(index, { align });
      return true;
    };
    const indexOf = (id: string) =>
      items.findIndex(
        (item) => item.type === "transaction" && item.transaction.id === id
      );
    return {
      scrollToTransaction: (id) => scrollTo(indexOf(id), "center"),
      revealTransaction: (id, behavior) => {
        const index = indexOf(id);
        const list = parentRef.current;
        const row = virtualizer.measurementsCache[index];
        if (!list || !row) return scrollTo(index, "center");
        const isCovered = () =>
          list.getBoundingClientRect().top + row.end - list.scrollTop >
          window.innerHeight - COVERED;
        if (row.start < list.scrollTop + MONTH_HEIGHT || isCovered())
          scrollTo(index, "center");
        // The list itself goes on below the screen when the page is at its top.
        if (isCovered())
          list.scrollIntoView({
            block: "end",
            behavior: prefersCalm() ? "auto" : behavior,
          });
        return true;
      },
      scrollToMonth: (monthKey) =>
        scrollTo(
          items.findIndex(
            (item) => item.type === "header" && item.monthKey === monthKey
          ),
          "start"
        ),
    };
  }, [virtualizer, items]);

  // Reports the month that is at the top, so that the spending bar never says
  // another one than the list.
  const reportedMonth = useRef<string | null>(null);
  useEffect(() => {
    const element = parentRef.current;
    if (!onVisibleMonthChange || !element) return;

    let frame = 0;
    const detect = () => {
      frame = 0;
      const top = element.scrollTop + MONTH_GAP;
      const months = stretches.filter(({ day }) => !day);
      const month = (
        months
          .filter(
            ({ from }) =>
              (virtualizer.measurementsCache[from]?.start ?? 0) <= top
          )
          .at(-1) ?? months[0]
      )?.monthKey;
      if (!month || month === reportedMonth.current) return;
      reportedMonth.current = month;
      onVisibleMonthChange(month);
    };
    const onScroll = () => {
      frame ||= requestAnimationFrame(detect);
    };

    element.addEventListener("scroll", onScroll, { passive: true });
    detect();
    return () => {
      element.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, [virtualizer, stretches, onVisibleMonthChange]);

  const momentIndex = moment
    ? items.findIndex(
        (item) =>
          item.type === "transaction" && item.transaction.id === moment.id
      )
    : -1;
  const isNew = moment?.kind === "new";
  const isDeleted = moment?.kind === "deleted";

  // Where the rows are while a deleted one is on its way out. Once it is gone,
  // the ones below close up from there.
  const placesRef = useRef<Map<unknown, number>>(undefined);
  const isLeaving = isDeleted && momentIndex !== -1;
  useLayoutEffect(() => {
    const rows = virtualizer.getVirtualItems();
    if (isLeaving) {
      placesRef.current = new Map(rows.map(({ key, start }) => [key, start]));
      return;
    }
    const places = placesRef.current;
    placesRef.current = undefined;
    if (!places || prefersCalm()) return;
    for (const { key, index, start } of rows) {
      const gap = (places.get(key) ?? start) - start;
      if (gap <= 0) continue;
      // Not `transform`, which is where the list puts a row.
      parentRef.current
        ?.querySelectorAll(`[data-index="${index}"], [data-from="${index}"]`)
        .forEach((element) =>
          element.animate?.(
            [{ translate: `0 ${gap}px` }, { translate: "0 0" }],
            { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
          )
        );
    }
  });

  const renderItem = (item: ListItem) => {
    switch (item.type) {
      case "loading":
        return (
          <Section aria-busy>
            <SectionContent>
              {Array.from({ length: 6 }, (_, index) => (
                <TransactionRowSkeleton key={index} separator={index > 0} />
              ))}
            </SectionContent>
          </Section>
        );
      case "empty":
        return empty;
      case "header":
        return (
          // Only its place. What you see is in `renderStretch`, and stays there.
          <SectionHeader aria-hidden variant="title">
            &nbsp;
          </SectionHeader>
        );
      case "transaction":
        return (
          <TransactionItem
            chatId={chatId}
            transaction={item.transaction}
            first={item.first}
            last={item.last}
            sortBy={sortBy}
            chatRows={chatRows}
            selected={item.transaction.id === selectedId}
            moment={item.transaction.id === moment?.id ? moment : undefined}
            flash={flashIds.includes(item.transaction.id)}
            onOpen={onOpen}
          />
        );
      case "end":
        // The spending bar floats over the end of the list.
        return (
          <p className="text-footnote text-muted-foreground px-4 pb-24 text-center">
            That’s all the transactions!
          </p>
        );
    }
  };

  const rows = virtualizer.getVirtualItems();
  const firstRow = rows[0]?.index ?? 0;
  const lastRow = rows.at(-1)?.index ?? -1;

  const renderStretch = ({ from, to, monthKey, day }: Stretch) => {
    const first = virtualizer.measurementsCache[from];
    const last = virtualizer.measurementsCache[to - 1];
    if (!first || !last) return null;
    return (
      <StretchLabel
        key={`${day ? "day" : "month"}-${items[from].key}`}
        from={from}
        monthKey={monthKey}
        day={day}
        top={first.start}
        height={last.end - first.start}
        makesRoom={isNew && momentIndex !== -1 && from > momentIndex}
        // Goes with the only row it has.
        isGoing={
          isLeaving &&
          from <= momentIndex &&
          momentIndex < to &&
          to - from === (day ? 1 : 2)
        }
      />
    );
  };

  return (
    <div
      ref={parentRef}
      data-slot="transaction-list"
      className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain contain-strict"
    >
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {rows.map((row) => {
          const item = items[row.index];
          if (!item) return null;
          return (
            <div
              key={row.key}
              ref={virtualizer.measureElement}
              data-index={row.index}
              className={cn(
                "absolute inset-x-0 top-0 flow-root",
                row.index === momentIndex && "z-10",
                // The rows below make room.
                isNew &&
                  momentIndex !== -1 &&
                  row.index > momentIndex &&
                  "motion-safe:animate-make-room"
              )}
              style={{ transform: `translateY(${row.start}px)` }}
            >
              {row.index === momentIndex &&
                !isDeleted &&
                item.type === "transaction" && (
                  <BananaPeek
                    name={
                      !isNew
                        ? "wise-elder"
                        : item.transaction.type === "expense"
                          ? "loving-it"
                          : "cash"
                    }
                    className="bottom-full right-8"
                  />
                )}
              {renderItem(item)}
              {row.index === momentIndex &&
                isNew &&
                item.type === "transaction" && (
                  <div
                    aria-hidden
                    className={cn(
                      "inset-x-(--page-x) pointer-events-none absolute top-0 -z-10 motion-reduce:hidden",
                      item.last ? "bottom-(--section-gap)" : "bottom-0"
                    )}
                  >
                    <Thump />
                  </div>
                )}
            </div>
          );
        })}
        {stretches
          .filter(({ from, to }) => from <= lastRow && to > firstRow)
          .map(renderStretch)}
      </div>
    </div>
  );
};

interface StretchLabelProps extends Omit<Stretch, "to"> {
  top: number;
  height: number;
  makesRoom: boolean;
  isGoing: boolean;
}

/** Lies over its rows. What it says stays in view for as long as they do. */
const StretchLabel = memo(
  ({
    from,
    monthKey,
    day,
    top,
    height,
    makesRoom,
    isGoing,
  }: StretchLabelProps) => (
    <div
      data-from={from}
      className={cn(
        "pointer-events-none absolute inset-x-0",
        day ? "z-10" : "z-20",
        makesRoom && "motion-safe:animate-make-room"
      )}
      style={{ top: day ? top : top - MONTH_GAP, height }}
    >
      {day ? (
        <div
          // Every row has it too, for screen readers.
          aria-hidden
          className={cn(
            "mx-(--page-x) sticky flex w-fit px-4 pt-3",
            isGoing && "animate-toss-calm"
          )}
          style={{ top: DAY_TOP }}
        >
          <RowDate date={day} under="weekday" />
        </div>
      ) : (
        <div
          className={cn(
            "bg-background after:from-background after:bg-linear-to-b sticky top-0 pt-2 after:absolute after:inset-x-0 after:top-full after:h-2 after:to-transparent",
            isGoing && "animate-toss-calm"
          )}
        >
          <SectionHeader variant="title" className="mx-(--page-x)">
            {formatMonthKey(monthKey)}
          </SectionHeader>
        </div>
      )}
    </div>
  )
);
StretchLabel.displayName = "StretchLabel";

interface TransactionItemProps {
  chatId: number;
  transaction: CombinedTransaction;
  first: boolean;
  last: boolean;
  sortBy: "date" | "createdAt";
  chatRows: ChatCategoryRow[];
  selected: boolean;
  moment?: RowMoment;
  flash: boolean;
  onOpen: (transaction: CombinedTransaction) => void;
}

/** One row of a month's card. Every row draws its own part of the card. */
const TransactionItem = memo(
  ({
    chatId,
    transaction,
    first,
    last,
    chatRows,
    moment,
    onOpen,
    ...state
  }: TransactionItemProps) => {
    const row = {
      ...state,
      separator: !first,
      hidesDate: true,
      onOpen: () => onOpen(transaction),
    };
    const { kind, before } = moment ?? {};
    return (
      <div
        data-transaction-id={transaction.id}
        inert={kind === "deleted"}
        className={cn(
          "bg-card mx-(--page-x) overflow-hidden",
          first && "rounded-t-card",
          last && "rounded-b-card mb-(--section-gap)",
          kind === "new" &&
            "animate-land motion-reduce:animate-land-calm motion-safe:**:data-[slot=cell-media]:animate-hop",
          kind === "edited" && "animate-press motion-reduce:animate-land-calm",
          kind === "deleted" && "animate-toss motion-reduce:animate-toss-calm"
        )}
      >
        {transaction.type === "expense" && (
          <ChatExpenseCell
            {...row}
            expense={transaction}
            categoryEmoji={
              resolveCategory(transaction.categoryId, chatRows)?.emoji
            }
            before={before}
            oldEmoji={
              before && resolveCategory(before.categoryId, chatRows)?.emoji
            }
          />
        )}
        {transaction.type === "settlement" && (
          <ChatSettlementCell {...row} settlement={transaction} />
        )}
        {transaction.type === "transfer" && (
          <ChatTransferCell {...row} chatId={chatId} transfer={transaction} />
        )}
      </div>
    );
  }
);
TransactionItem.displayName = "TransactionItem";

export default TransactionList;
