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
      sameDay: boolean;
    };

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
            sameDay:
              index > 0 &&
              isSameDay(transaction[sortBy], transactions[index - 1][sortBy]),
          })),
        ];
      }),
      { type: "end", key: "end" },
    ];
  }, [loading, sortedKeys, groupedTransactions, sortBy]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) =>
      SIZES[getLook()][items[index]?.type ?? "transaction"],
    overscan: 5,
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
        if (row.start < list.scrollTop || isCovered())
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

  // Reports the month that fills most of the screen. At the end of the list it
  // is the last month, which can be too short to ever fill most of it.
  const reportedMonth = useRef<string | null>(null);
  useEffect(() => {
    const element = parentRef.current;
    if (!onVisibleMonthChange || !element) return;

    let frame = 0;
    const detect = () => {
      frame = 0;
      const start = virtualizer.scrollOffset ?? 0;
      const end = start + element.clientHeight;
      const visible = virtualizer.getVirtualItems().flatMap((row) => {
        const item = items[row.index];
        const height = Math.min(row.end, end) - Math.max(row.start, start);
        return item && "monthKey" in item && height > 0
          ? [{ monthKey: item.monthKey, height }]
          : [];
      });

      let month = visible.at(-1)?.monthKey;
      if (start === 0 || end < element.scrollHeight - 1) {
        const heights = new Map<string, number>();
        for (const { monthKey, height } of visible)
          heights.set(monthKey, (heights.get(monthKey) ?? 0) + height);
        month = [...heights].sort((a, b) => b[1] - a[1])[0]?.[0];
      }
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
  }, [virtualizer, items, onVisibleMonthChange]);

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
        ?.querySelector(`[data-index="${index}"]`)
        ?.animate?.([{ translate: `0 ${gap}px` }, { translate: "0 0" }], {
          duration: 260,
          easing: "cubic-bezier(0.32, 0.72, 0, 1)",
        });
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
          <SectionHeader
            variant="title"
            className={cn(
              "mx-(--page-x)",
              // Goes with the only row of its month.
              isLeaving &&
                groupedTransactions[item.monthKey].every(
                  ({ id }) => id === moment.id
                ) &&
                "animate-toss-calm"
            )}
          >
            {formatMonthKey(item.monthKey)}
          </SectionHeader>
        );
      case "transaction":
        return (
          <TransactionItem
            chatId={chatId}
            transaction={item.transaction}
            first={item.first}
            last={item.last}
            sameDay={item.sameDay}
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

  return (
    <div
      ref={parentRef}
      data-slot="transaction-list"
      className="no-scrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain pt-3 contain-strict"
    >
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((row) => {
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
      </div>
    </div>
  );
};

interface TransactionItemProps {
  chatId: number;
  transaction: CombinedTransaction;
  first: boolean;
  last: boolean;
  sameDay: boolean;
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
