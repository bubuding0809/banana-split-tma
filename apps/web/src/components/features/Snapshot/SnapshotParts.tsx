import type { ReactNode } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { Section, SectionContent } from "@repo/ui/components/section";
import { formatCurrencyWithCode } from "@/utils/financial";
import { RowDate, RowDetails } from "../Chat/ExpenseRowParts";

/** Page titles, for the `title` search param. */
export const SNAPSHOT_TITLES = {
  list: "📸 Snapshots",
  details: "📸 Snapshot",
  create: "📸 New snapshot",
  edit: "📸 Edit snapshot",
} as const;

export const countExpenses = (count: number) =>
  `${count} ${count === 1 ? "expense" : "expenses"}`;

interface SnapshotExpenseCellProps {
  /** Left out under a heading with the category. */
  emoji?: string;
  description: string;
  payerName: string;
  amount: number;
  /** The user's own part. */
  share: number;
  currency: string;
  /** Left out under a heading with the date. */
  date?: Date | string;
}

export const SnapshotExpenseCell = ({
  emoji,
  description,
  payerName,
  amount,
  share,
  currency,
  date,
}: SnapshotExpenseCellProps) => (
  <Cell className="py-3">
    {date && <RowDate date={new Date(date)} under="month" />}
    {emoji && (
      <CellMedia variant="avatar">
        <EmojiTile>{emoji}</EmojiTile>
      </CellMedia>
    )}
    <CellContent className="gap-0.5">
      <CellTitle wrap className="font-medium">
        {description}
      </CellTitle>
      <RowDetails details={[formatCurrencyWithCode(amount, currency)]}>
        {payerName}
      </RowDetails>
    </CellContent>
    <CellAside className="gap-0.5">
      <span>{formatCurrencyWithCode(share, currency)}</span>
      <CellCaption>your share</CellCaption>
    </CellAside>
  </Cell>
);

export const EmptySection = ({
  media,
  title,
  description,
  children,
}: {
  media: string;
  title?: string;
  description: string;
  children?: ReactNode;
}) => (
  <Section>
    <SectionContent>
      <Empty>
        <EmptyMedia>{media}</EmptyMedia>
        {title && <EmptyTitle>{title}</EmptyTitle>}
        <EmptyDescription>{description}</EmptyDescription>
        {children && <EmptyContent>{children}</EmptyContent>}
      </Empty>
    </SectionContent>
  </Section>
);

const isNotFound = (error: unknown) =>
  (error as { data?: { code?: string } } | null)?.data?.code === "NOT_FOUND";

/** Instead of a snapshot that is gone or did not load. */
export const SnapshotError = ({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) =>
  isNotFound(error) ? (
    <EmptySection
      media="🫥"
      title="Snapshot not found"
      description="It has been deleted or does not exist."
    />
  ) : (
    <EmptySection
      media="😵‍💫"
      title="Could not load this snapshot"
      description="Check your connection and try again."
    >
      <Button onClick={onRetry}>Try again</Button>
    </EmptySection>
  );
