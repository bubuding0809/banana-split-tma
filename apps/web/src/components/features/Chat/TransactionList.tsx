import { useVirtualizer } from "@tanstack/react-virtual";
import { isSameDay } from "date-fns";
import {
  memo,
  type ReactNode,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from "react";
import { type ChatCategoryRow, resolveCategory } from "@repo/categories";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import { Thump } from "@repo/wrapped/Poof";
import type {
  CombinedTransaction,
  GroupedTransactions,
} from "@/types/transaction.types";
import { formatMonthKey } from "@/utils/date";
import BananaPeek from "../Moments/BananaPeek";
import ChatExpenseCell from "./ChatExpenseCell";
import ChatSettlementCell from "./ChatSettlementCell";
import ChatTransferCell from "./ChatTransferCell";
import { TransactionRowSkeleton } from "./TransactionRow";

export interface TransactionListRef {
  /** False when the filters hide it. */
  scrollToTransaction: (transactionId: string) => boolean;
  /** Scrolls to the heading of a month. False when the filters hide it. */
  scrollToMonth: (monthKey: string) => boolean;
}

type ListItem =
  | { type: "top" | "loading" | "empty" | "end"; key: string }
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

const ROW_HEIGHT = 66;
const SIZES: Record<ListItem["type"], number> = {
  top: 76,
  loading: 6 * ROW_HEIGHT,
  empty: 240,
  header: 31,
  transaction: ROW_HEIGHT,
  end: 120,
};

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
  /** A new expense or payment. Its row gets a small welcome. */
  landingId?: string;
  /** Scrolls with the list, above it. */
  top?: ReactNode;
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
  landingId,
  top,
  empty,
  onOpen,
  onVisibleMonthChange,
}: TransactionListProps) => {
  const parentRef = useRef<HTMLDivElement>(null);
  const hasTop = Boolean(top);

  const items = useMemo((): ListItem[] => {
    const start: ListItem[] = hasTop ? [{ type: "top", key: "top" }] : [];
    if (loading) return [...start, { type: "loading", key: "loading" }];
    if (sortedKeys.length === 0)
      return [...start, { type: "empty", key: "empty" }];
    return [
      ...start,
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
  }, [hasTop, loading, sortedKeys, groupedTransactions, sortBy]);

  const virtualizer = useVirtualizer({
    count: items.length,
    getScrollElement: () => parentRef.current,
    estimateSize: (index) => SIZES[items[index]?.type ?? "transaction"],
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
    return {
      scrollToTransaction: (id) =>
        scrollTo(
          items.findIndex(
            (item) => item.type === "transaction" && item.transaction.id === id
          ),
          "center"
        ),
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

  const landingIndex = landingId
    ? items.findIndex(
        (item) =>
          item.type === "transaction" && item.transaction.id === landingId
      )
    : -1;

  const renderItem = (item: ListItem) => {
    switch (item.type) {
      case "top":
        return top;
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
          <SectionHeader variant="title" className="mx-4">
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
            landing={item.transaction.id === landingId}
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
                row.index === landingIndex && "z-10",
                // The rows below make room.
                landingIndex !== -1 &&
                  row.index > landingIndex &&
                  "motion-safe:animate-make-room"
              )}
              style={{ transform: `translateY(${row.start}px)` }}
            >
              {row.index === landingIndex && item.type === "transaction" && (
                <BananaPeek
                  name={
                    item.transaction.type === "expense" ? "loving-it" : "cash"
                  }
                  className="bottom-full right-8"
                />
              )}
              {renderItem(item)}
              {row.index === landingIndex && item.type === "transaction" && (
                <div
                  aria-hidden
                  className={cn(
                    "pointer-events-none absolute inset-x-4 top-0 -z-10 motion-reduce:hidden",
                    item.last ? "bottom-6" : "bottom-0"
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
  landing: boolean;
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
    landing,
    onOpen,
    ...state
  }: TransactionItemProps) => {
    const row = {
      ...state,
      separator: !first,
      onOpen: () => onOpen(transaction),
    };
    return (
      <div
        data-transaction-id={transaction.id}
        className={cn(
          "bg-card mx-4 overflow-hidden",
          first && "rounded-t-card",
          last && "rounded-b-card mb-6",
          landing &&
            "animate-land motion-reduce:animate-land-calm motion-safe:**:data-[slot=cell-media]:animate-hop"
        )}
      >
        {transaction.type === "expense" && (
          <ChatExpenseCell
            {...row}
            expense={transaction}
            categoryEmoji={
              resolveCategory(transaction.categoryId, chatRows)?.emoji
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
