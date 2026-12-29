import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Repeat } from "lucide-react";
import type { ReactNode } from "react";
import {
  Cell,
  CellAside,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import type { SaveState } from "../Expense/pendingExpenses";
import { RowDate, RowDetails } from "./ExpenseRowParts";

/** What the list passes to every kind of row. */
export interface TransactionRowState {
  sortBy: "date" | "createdAt";
  /** The row above is from the same day. */
  sameDay: boolean;
  /** False for the first row of a month. */
  separator: boolean;
  /** Its details are open. */
  selected: boolean;
  /** Just jumped to. */
  flash: boolean;
  onOpen: () => void;
}

interface TransactionRowProps extends TransactionRowState {
  transaction: { date: Date | string; createdAt: Date | string };
  media: ReactNode;
  title: ReactNode;
  /** First part of the second line. */
  description: ReactNode;
  amount?: string;
  /** The amount before an edit. */
  oldAmount?: string;
  aside: ReactNode;
  loading?: boolean;
  recurring?: boolean;
  saveState?: SaveState;
}

const TransactionRow = ({
  transaction,
  sortBy,
  sameDay,
  separator,
  selected,
  flash,
  onOpen,
  media,
  title,
  description,
  amount,
  oldAmount,
  aside,
  loading = false,
  recurring = false,
  saveState,
}: TransactionRowProps) => (
  <Cell
    separator={separator}
    selected={selected}
    className={cn(
      "py-3 transition-colors duration-300",
      flash && "bg-primary/25",
      // The picture stays clear, because it says that it is saving.
      saveState && "*:transition-opacity *:duration-300",
      saveState === "saving" && "*:not-data-[slot=cell-media]:opacity-50",
      saveState === "saved" && "animate-settle"
    )}
    render={
      <button
        type="button"
        onClick={() => {
          hapticFeedback.selectionChanged.ifAvailable();
          onOpen();
        }}
      />
    }
  >
    <RowDate
      date={new Date(transaction[sortBy])}
      under="weekday"
      repeated={sameDay}
    />
    <CellMedia variant="avatar">{media}</CellMedia>
    <CellContent className="gap-0.5">
      <CellTitle className="flex items-center gap-1.5 font-medium">
        <span className="truncate">{title}</span>
        {recurring && (
          <Repeat
            role="img"
            aria-label="Recurring"
            className="text-muted-foreground size-3.5 flex-none"
            strokeWidth={2.4}
          />
        )}
      </CellTitle>
      {loading ? (
        <Skeleton className="my-0.5 w-32" />
      ) : (
        <RowDetails
          details={amount ? [amount] : []}
          oldDetails={oldAmount ? [oldAmount] : []}
        >
          {description}
        </RowDetails>
      )}
    </CellContent>
    {aside}
  </Cell>
);

export const TransactionRowSkeleton = ({
  separator,
}: {
  separator: boolean;
}) => (
  <Cell aria-hidden separator={separator} className="android:h-[65px] h-[66px]">
    <CellMedia variant="avatar">
      <Skeleton className="size-10 rounded-full" />
    </CellMedia>
    <CellContent className="gap-2">
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-3 w-36" />
    </CellContent>
    <CellAside className="gap-2">
      <Skeleton className="h-4 w-16" />
      <Skeleton className="h-3 w-12" />
    </CellAside>
  </Cell>
);

export default TransactionRow;
