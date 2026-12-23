import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Plus } from "lucide-react";
import type { RouterOutputs } from "@dko/trpc";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useLastValue } from "@/hooks/useLastValue";
import { useLeaveToChat } from "@/hooks/useLeaveToChat";
import { formatSnapshotDateRange } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import SnapshotDetailsModal from "./SnapshotDetailsModal";
import { countExpenses, EmptySection, SNAPSHOT_TITLES } from "./SnapshotParts";

const routeApi = getRouteApi("/_tma/chat/$chatId_/snapshots");

type Snapshot = RouterOutputs["snapshot"]["getByChat"][number];

const dateRangeOf = (expenses: Snapshot["expenses"]) => {
  if (expenses.length === 0) return "No expenses";
  const times = expenses.map(({ date }) => new Date(date).getTime());
  return formatSnapshotDateRange(
    new Date(Math.min(...times)),
    new Date(Math.max(...times))
  );
};

const SnapshotCell = ({
  snapshot,
  onOpen,
}: {
  snapshot: Snapshot;
  onOpen: () => void;
}) => {
  const { status, aggregations } = useSnapshotAggregations(snapshot.id);
  return (
    <Cell render={<button type="button" onClick={onOpen} />}>
      <CellContent>
        <CellTitle className="font-semibold">{snapshot.title}</CellTitle>
        <CellCaption>{dateRangeOf(snapshot.expenses)}</CellCaption>
      </CellContent>
      <CellAside>
        {aggregations ? (
          <span className="text-destructive">
            {formatCurrencyWithCode(
              aggregations.userShareInBase,
              aggregations.baseCurrency
            )}
          </span>
        ) : status === "error" ? (
          <span className="text-muted-foreground">~</span>
        ) : (
          <Skeleton className="my-1 w-16" />
        )}
        <CellCaption>{countExpenses(snapshot.expenses.length)}</CellCaption>
      </CellAside>
    </Cell>
  );
};

const SnapshotPage = ({ chatId }: { chatId: number }) => {
  const { snapshotId } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const leaveToChat = useLeaveToChat(chatId);
  // Keeps the drawer filled while it closes.
  const shownId = useLastValue(snapshotId);

  const snapshotsQuery = trpc.snapshot.getByChat.useQuery({ chatId });
  const snapshots = snapshotsQuery.data;

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    leaveToChat({ selectedTab: "transaction" });
  });

  const setOpen = (id: string | undefined) =>
    navigate({
      search: (prev) => ({ ...prev, snapshotId: id }),
      replace: true,
    });
  const handleCreate = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    navigate({
      to: "/chat/$chatId/create-snapshot",
      params: { chatId: String(chatId) },
      search: { title: SNAPSHOT_TITLES.create },
    });
  };

  return (
    <TelegramScreen>
      {snapshotsQuery.isError ? (
        <EmptySection
          media="😵‍💫"
          title="Could not load your snapshots"
          description="Check your connection and try again."
        >
          <Button onClick={() => snapshotsQuery.refetch()}>Try again</Button>
        </EmptySection>
      ) : snapshots?.length === 0 ? (
        <EmptySection
          media="📸"
          description="Create snapshots of your expenses to see how much you spent"
        >
          <Button onClick={handleCreate}>
            <Plus className="size-5" />
            Add snapshot
          </Button>
        </EmptySection>
      ) : (
        <Section aria-busy={!snapshots}>
          <SectionContent>
            <Cell
              tone="primary"
              render={<button type="button" onClick={handleCreate} />}
            >
              <CellMedia>
                <Plus />
              </CellMedia>
              <CellContent>
                <CellTitle>Add snapshot</CellTitle>
              </CellContent>
            </Cell>
            {snapshots
              ? snapshots.map((snapshot) => (
                  <SnapshotCell
                    key={snapshot.id}
                    snapshot={snapshot}
                    onOpen={() => {
                      hapticFeedback.selectionChanged.ifAvailable();
                      setOpen(snapshot.id);
                    }}
                  />
                ))
              : Array.from({ length: 3 }, (_, index) => (
                  <Cell key={index} aria-hidden>
                    <CellContent className="gap-1.5">
                      <Skeleton className="h-4 w-36" />
                      <Skeleton className="h-3 w-24" />
                    </CellContent>
                    <CellAside className="gap-1.5">
                      <Skeleton className="h-4 w-16" />
                      <Skeleton className="h-3 w-14" />
                    </CellAside>
                  </Cell>
                ))}
          </SectionContent>
        </Section>
      )}
      {shownId && (
        <SnapshotDetailsModal
          key={shownId}
          chatId={chatId}
          snapshotId={shownId}
          open={Boolean(snapshotId)}
          onOpenChange={(open) => !open && setOpen(undefined)}
        />
      )}
    </TelegramScreen>
  );
};

export default SnapshotPage;
