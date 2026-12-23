import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ArrowRight, Repeat } from "lucide-react";
import type { ReactNode } from "react";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { formatExpenseDateShort } from "@/utils/date";

/** What the list passes to every kind of row. */
export interface TransactionRowState {
  sortBy: "date" | "createdAt";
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
  label: ReactNode;
  title: ReactNode;
  caption: ReactNode;
  aside: ReactNode;
  loading?: boolean;
  recurring?: boolean;
}

const TransactionRow = ({
  transaction,
  sortBy,
  separator,
  selected,
  flash,
  onOpen,
  media,
  label,
  title,
  caption,
  aside,
  loading = false,
  recurring = false,
}: TransactionRowProps) => (
  <Cell
    separator={separator}
    selected={selected}
    className={cn("transition-colors duration-300", flash && "bg-primary/25")}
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
    <CellMedia variant="avatar">{media}</CellMedia>
    <CellContent>
      <CellLabel className="text-muted-foreground mb-0 truncate">
        {loading ? <Skeleton className="my-0.5 w-24" /> : label}
      </CellLabel>
      <CellTitle className="tabular-nums">{title}</CellTitle>
      <CellCaption className="truncate">
        {loading ? <Skeleton className="my-0.5 w-32" /> : caption}
      </CellCaption>
    </CellContent>
    <CellAside className="self-start">
      <span className="text-footnote text-muted-foreground flex items-center gap-1 font-medium">
        {recurring && (
          <Repeat
            role="img"
            aria-label="Recurring"
            className="size-[13px]"
            strokeWidth={2.6}
          />
        )}
        {formatExpenseDateShort(new Date(transaction[sortBy]))}
      </span>
      {aside}
    </CellAside>
  </Cell>
);

export const MemberPair = ({ from, to }: { from: number; to: number }) => (
  <span className="text-muted-foreground mt-1 flex items-center gap-[5px]">
    <MemberAvatar userId={from} size={26} />
    <ArrowRight role="img" aria-label="to" className="size-4" />
    <MemberAvatar userId={to} size={26} />
  </span>
);

export const TransactionRowSkeleton = ({
  separator,
}: {
  separator: boolean;
}) => (
  <Cell aria-hidden separator={separator} className="h-[76px]">
    <CellMedia variant="avatar">
      <Skeleton className="size-10 rounded-full" />
    </CellMedia>
    <CellContent className="gap-1.5">
      <Skeleton className="h-3 w-20" />
      <Skeleton className="h-4 w-28" />
      <Skeleton className="h-3 w-36" />
    </CellContent>
    <CellAside className="gap-1.5 self-start">
      <Skeleton className="h-3 w-12" />
      <Skeleton className="h-4 w-16" />
    </CellAside>
  </Cell>
);

export default TransactionRow;
