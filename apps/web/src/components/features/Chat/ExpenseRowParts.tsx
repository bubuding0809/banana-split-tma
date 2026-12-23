import { Fragment, type ReactNode } from "react";
import { format } from "date-fns";
import { CellAside, CellCaption, CellControl } from "@repo/ui/components/cell";
import { cn } from "@repo/ui/lib/utils";
import { formatCurrencyWithCode, sumDecimals } from "@/utils/financial";

/** Parts of a two-line row, for the transaction list and the snapshots. */

/** The day in front of a row, like a page of a calendar. */
export const RowDate = ({
  date,
  under,
  repeated = false,
}: {
  date: Date;
  /** The month, unless a heading already says it. */
  under: "weekday" | "month";
  /** The row above has the same date. Hides it, but not for screen readers. */
  repeated?: boolean;
}) => (
  <CellControl
    className={cn("flex-col self-start pr-3 pt-px", repeated && "opacity-0")}
  >
    <span className="text-heading/6 font-medium tabular-nums">
      {format(date, "d")}
    </span>
    <CellCaption className="text-caption/4">
      {format(date, under === "weekday" ? "EEE" : "MMM")}
    </CellCaption>
  </CellControl>
);

/**
 * The second line, like "Alex · A$24.00". Breaks between the parts
 * when they do not fit, so a long amount never pushes out the name.
 */
export const RowDetails = ({
  children,
  details,
}: {
  children: ReactNode;
  details: string[];
}) => (
  <CellCaption className="tabular-nums">
    <span className="inline-block max-w-full truncate align-bottom">
      {children}
    </span>
    {details.map((detail) => (
      <Fragment key={detail}>
        {" · "}
        <span className="whitespace-nowrap">{detail}</span>
      </Fragment>
    ))}
  </CellCaption>
);

interface ExpenseParts {
  payerId: number;
  shares: { userId: number; amount: number | null }[];
}

/** What an expense means for the user: money they lent, or borrowed. */
export const relationOf = (
  { payerId, shares }: ExpenseParts,
  userId: number
): { note: string; amount?: number; tone?: string } => {
  const own = shares.find((share) => share.userId === userId);
  const isPayer = payerId === userId;
  if (!isPayer && !own) return { note: "unrelated" };
  const amount = isPayer
    ? sumDecimals(
        shares
          .filter((share) => share !== own)
          .map((share) => share.amount ?? 0)
      ).toNumber()
    : (own?.amount ?? 0);
  // Nobody else has a part in it, like most expenses in a personal chat.
  if (isPayer && own?.amount && amount === 0)
    return { note: "just you", amount: own.amount };
  if (amount === 0) return { note: "even" };
  return isPayer
    ? { note: "lent", amount, tone: "text-success" }
    : { note: "borrowed", amount, tone: "text-destructive" };
};

export const RelationAside = ({
  expense,
  userId,
}: {
  expense: ExpenseParts & { currency: string };
  userId: number;
}) => {
  const { note, amount, tone } = relationOf(expense, userId);
  return (
    <CellAside className="gap-0.5">
      {amount !== undefined && (
        <span className={tone}>
          {formatCurrencyWithCode(amount, expense.currency)}
        </span>
      )}
      <CellCaption>{note}</CellCaption>
    </CellAside>
  );
};
