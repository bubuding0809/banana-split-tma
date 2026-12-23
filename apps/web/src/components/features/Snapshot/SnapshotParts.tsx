import type { ReactNode } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellDescription,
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
import { formatExpenseDate } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";

/** Page titles, for the `title` search param. */
export const SNAPSHOT_TITLES = {
  list: "📸 Snapshots",
  charts: "📸 Snapshot",
  create: "📸 Create snapshot",
  edit: "📸 Edit snapshot",
} as const;

export const countExpenses = (count: number) =>
  `${count} ${count === 1 ? "expense" : "expenses"}`;

interface SnapshotExpenseCellProps {
  emoji?: string;
  description: string;
  payerName: string;
  amount: number;
  /** The user's own part. */
  share: number;
  currency: string;
  date: Date | string;
}

export const SnapshotExpenseCell = ({
  emoji = "❓",
  description,
  payerName,
  amount,
  share,
  currency,
  date,
}: SnapshotExpenseCellProps) => (
  <Cell>
    <CellMedia variant="avatar">
      <EmojiTile>{emoji}</EmojiTile>
    </CellMedia>
    <CellContent>
      <CellTitle wrap className="font-semibold">
        {description}
      </CellTitle>
      <CellDescription className="text-foreground">
        {payerName} spent {formatCurrencyWithCode(amount, currency)}
      </CellDescription>
      <CellCaption>{formatExpenseDate(new Date(date))}</CellCaption>
    </CellContent>
    <CellAside>
      <span className="text-destructive">
        {formatCurrencyWithCode(share, currency)}
      </span>
      <CellCaption>Share</CellCaption>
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
