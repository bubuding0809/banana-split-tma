import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { format } from "date-fns";
import { Pencil, Send } from "lucide-react";
import { type ReactNode, useState } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/accordion";
import { Button } from "@repo/ui/components/button";
import { avatarColor } from "@repo/ui/components/avatar";
import { BarChart } from "@repo/ui/components/bar-chart";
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
  PageHeader,
  PageHeaderAmount,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useBackButton } from "@/hooks/useBackButton";
import { useMemberName } from "@/hooks/useMemberName";
import { cn } from "@/utils/cn";
import { formatSnapshotDateRange } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { DeleteTransactionButton } from "../Chat/TransactionDetailsParts";
import { useIsSaving, useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";
import { useSaveSnapshot } from "./useSaveSnapshot";
import type {
  CategoryGroup,
  MemberTotal,
  SnapshotAggregations,
} from "./aggregations/computeSnapshotAggregations";
import CategoryBar, { categorySeed, TOP_CATEGORIES } from "./CategoryBar";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import {
  countExpenses,
  EmptySection,
  SnapshotError,
  SnapshotExpenseCell,
  SNAPSHOT_TITLES,
} from "./SnapshotParts";

export const SNAPSHOT_VIEWS = ["cat", "date", "people"] as const;
type SnapshotView = (typeof SNAPSHOT_VIEWS)[number];

const routeApi = getRouteApi("/_tma/chat/$chatId_/snapshots_/$snapshotId");

interface GroupRowProps {
  id: string;
  media: ReactNode;
  title: string;
  /** The same color as its part of the bar. */
  seed?: string;
  share: number;
  total: number;
  baseCurrency: string;
  items: CategoryGroup["items"];
  showDates: boolean;
}

/** One category or day. Opens to the expenses in it. */
const GroupRow = ({
  id,
  media,
  title,
  seed,
  share,
  total,
  baseCurrency,
  items,
  showDates,
}: GroupRowProps) => {
  const userId = useSignal(initData.user)?.id;
  return (
    <AccordionItem value={id}>
      <AccordionTrigger
        onClick={() => hapticFeedback.selectionChanged.ifAvailable()}
      >
        <CellMedia variant="avatar">{media}</CellMedia>
        <CellContent>
          <CellTitle>{title}</CellTitle>
          <CellCaption className="flex items-center gap-1.5 tabular-nums">
            {seed && (
              <span
                aria-hidden
                className={cn(
                  "bg-linear-to-b size-2 flex-none rounded-full",
                  avatarColor(seed)
                )}
              />
            )}
            <span className="truncate">
              {Math.round((share / total) * 100)}% · {items.length}{" "}
              {items.length === 1 ? "item" : "items"}
            </span>
          </CellCaption>
        </CellContent>
        <CellAside>{formatCurrencyWithCode(share, baseCurrency)}</CellAside>
      </AccordionTrigger>
      <AccordionContent className="text-foreground bg-muted/40 p-0">
        {items.map((item) => (
          <SnapshotExpenseCell
            key={item.id}
            emoji={showDates ? undefined : item.categoryEmoji}
            description={item.description}
            payerName={item.payerId === userId ? "You" : item.payer.firstName}
            amount={item.amountInBase}
            share={item.userShareInBase}
            currency={baseCurrency}
            date={showDates ? item.date : undefined}
          />
        ))}
      </AccordionContent>
    </AccordionItem>
  );
};

const MemberRow = ({
  chatId,
  member,
  most,
  baseCurrency,
}: {
  chatId: number;
  member: MemberTotal;
  most: number;
  baseCurrency: string;
}) => {
  const { name } = useMemberName(chatId, member.userId);
  return (
    <Cell>
      <CellMedia variant="avatar">
        <MemberAvatar userId={member.userId} />
      </CellMedia>
      <CellContent className="gap-1">
        <span className="flex justify-between gap-3">
          <CellTitle>{name}</CellTitle>
          <span className="text-body flex-none tabular-nums">
            {formatCurrencyWithCode(member.shareInBase, baseCurrency)}
          </span>
        </span>
        <span
          aria-hidden
          className="bg-muted block h-2 overflow-hidden rounded-full"
        >
          <span
            className="bg-primary animate-ui-grow-x block h-full origin-left rounded-full"
            style={{
              width: `${most > 0 ? (member.shareInBase / most) * 100 : 0}%`,
            }}
          />
        </span>
        <CellCaption className="tabular-nums">
          {member.paidInBase > 0
            ? `Paid ${formatCurrencyWithCode(member.paidInBase, baseCurrency)}`
            : "Paid nothing"}
        </CellCaption>
      </CellContent>
    </Cell>
  );
};

const NoShare = () => (
  <EmptySection
    media="🤷"
    title="Nothing here was yours"
    description="You have no share in these expenses. See People for who does."
  />
);

const Breakdown = ({
  chatId,
  aggregations,
}: {
  chatId: number;
  aggregations: SnapshotAggregations;
}) => {
  const { view = "cat" } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const { baseCurrency, byCategory, byDate, byMember, userShareInBase } =
    aggregations;
  const hasShare = byCategory.length > 0;
  const shared = { total: userShareInBase, baseCurrency };

  return (
    <Tabs
      value={view}
      onValueChange={(next) => {
        hapticFeedback.selectionChanged.ifAvailable();
        navigate({
          search: (prev) => ({ ...prev, view: next as SnapshotView }),
          replace: true,
        });
      }}
    >
      {/* Sticks below Telegram's own buttons. Hides the rows that go under it. */}
      <div className="bg-background px-(--page-x) sticky top-[calc(var(--inset-top,0px)-16px)] z-20 -mt-4 mb-1 pb-3 pt-6">
        <TabsList aria-label="Group by">
          <TabsTrigger value="cat" className="flex-1">
            Category
          </TabsTrigger>
          <TabsTrigger value="date" className="flex-1">
            Day
          </TabsTrigger>
          <TabsTrigger value="people" className="flex-1">
            People
          </TabsTrigger>
        </TabsList>
      </div>
      <TabsContent value="cat">
        {hasShare ? (
          <Section>
            <SectionContent>
              <div className="px-4 pb-3 pt-4">
                <CategoryBar
                  categories={byCategory}
                  className="animate-ui-grow-x h-3.5 origin-left"
                />
              </div>
              <Accordion multiple>
                {byCategory.map(
                  ({ key, emoji, title, items, totalInBase }, i) => (
                    <GroupRow
                      key={key}
                      id={key}
                      media={<EmojiTile>{emoji}</EmojiTile>}
                      title={title}
                      seed={i < TOP_CATEGORIES ? categorySeed(i) : undefined}
                      share={totalInBase}
                      items={items}
                      showDates
                      {...shared}
                    />
                  )
                )}
              </Accordion>
            </SectionContent>
          </Section>
        ) : (
          <NoShare />
        )}
      </TabsContent>
      <TabsContent value="date">
        {hasShare ? (
          <Section>
            <SectionContent>
              {byDate.length > 1 && (
                <BarChart
                  aria-label="Your share by day"
                  orientation="vertical"
                  data={byDate.map((group) => ({
                    key: group.key,
                    label: format(group.date, "d MMM"),
                    value: group.totalInBase,
                    count: group.items.length,
                  }))}
                  formatValue={(value) =>
                    formatCurrencyWithCode(value, baseCurrency)
                  }
                  getDetail={({ value, count }) =>
                    `${countExpenses(count)} · ${Math.round((value / userShareInBase) * 100)}% of total`
                  }
                />
              )}
              <Accordion multiple>
                {/* Like every list of expenses: newest first. */}
                {[...byDate]
                  .reverse()
                  .map(({ key, date, items, totalInBase }) => (
                    <GroupRow
                      key={key}
                      id={key}
                      media={
                        <span className="grid size-10 place-content-center text-center">
                          <span className="text-heading/6 font-medium tabular-nums">
                            {format(date, "d")}
                          </span>
                          <span className="text-caption/4 text-muted-foreground">
                            {format(date, "MMM")}
                          </span>
                        </span>
                      }
                      title={format(date, "EEEE")}
                      share={totalInBase}
                      items={items}
                      showDates={false}
                      {...shared}
                    />
                  ))}
              </Accordion>
            </SectionContent>
          </Section>
        ) : (
          <NoShare />
        )}
      </TabsContent>
      <TabsContent value="people">
        <Section>
          <SectionContent>
            {byMember.map((member) => (
              <MemberRow
                key={member.userId}
                chatId={chatId}
                member={member}
                most={byMember[0]!.shareInBase}
                baseCurrency={baseCurrency}
              />
            ))}
          </SectionContent>
          <SectionFooter>
            The bar is what each person&apos;s share cost. &ldquo;Paid&rdquo; is
            what they paid for everyone.
          </SectionFooter>
        </Section>
      </TabsContent>
    </Tabs>
  );
};

const Actions = ({
  chatId,
  snapshotId,
}: {
  chatId: number;
  snapshotId: string;
}) => {
  const navigate = routeApi.useNavigate();
  const { show } = useSnackbar();
  const [asking, setAsking] = useState(false);
  const saving = useIsSaving(snapshotId);
  const share = trpc.snapshot.shareSnapshotMessage.useMutation();

  const handleShare = async () => {
    try {
      await share.mutateAsync({ snapshotId });
    } catch (error) {
      console.error("Failed to share snapshot", error);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({
        title: "Could not share the snapshot",
        description: "Please try again.",
      });
      return;
    }
    hapticFeedback.notificationOccurred.ifAvailable("success");
    show({ title: "Shared to the group" });
  };

  return (
    <div className="mx-(--page-x) mb-4 grid grid-cols-2 gap-2">
      <Button
        variant="secondary"
        disabled={saving}
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          navigate({
            to: "/chat/$chatId/edit-snapshot/$snapshotId",
            params: { chatId: String(chatId), snapshotId },
            search: { prevTab: "transaction", title: SNAPSHOT_TITLES.edit },
          });
        }}
      >
        <Pencil className="size-5" />
        Edit
      </Button>
      <Button
        loading={share.isPending}
        disabled={saving}
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          setAsking(true);
        }}
      >
        {!share.isPending && <Send className="size-5" />}
        Share
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title="Share Snapshot"
        description="Share this snapshot to the group chat?"
        action="Share"
        onConfirm={handleShare}
      />
    </div>
  );
};

interface SnapshotFullPageProps {
  chatId: number;
  snapshotId: string;
}

export const SnapshotFullPage = ({
  chatId,
  snapshotId,
}: SnapshotFullPageProps) => {
  const navigate = routeApi.useNavigate();
  const { status, error, aggregations, retry } =
    useSnapshotAggregations(snapshotId);
  const { remove } = useSaveSnapshot(chatId);
  const saving = useIsSaving(snapshotId);
  const saveState = useSaveState(snapshotId);

  const goToList = (replace = false) =>
    navigate({
      to: "/chat/$chatId/snapshots",
      params: { chatId: String(chatId) },
      search: { title: SNAPSHOT_TITLES.list },
      replace,
    });
  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    goToList();
  });

  if (status === "error")
    return (
      <TelegramScreen>
        <SnapshotError error={error} onRetry={retry} />
      </TelegramScreen>
    );
  if (!aggregations)
    return <LoadingScreen>Loading your snapshot...</LoadingScreen>;

  const { details, dateRange, baseCurrency, totalInBase, userShareInBase } =
    aggregations;
  return (
    <TelegramScreen>
      <PageHeader>
        <PageHeaderTitle size="sm">
          {details.title}
          <SaveBadge
            state={saveState}
            className="static ml-2 inline-grid align-middle"
          />
        </PageHeaderTitle>
        <PageHeaderDescription className="text-callout mt-0">
          {dateRange
            ? formatSnapshotDateRange(dateRange.earliest, dateRange.latest)
            : "No expenses"}
        </PageHeaderDescription>
        <PageHeaderAmount>
          {formatCurrencyWithCode(userShareInBase, baseCurrency)}
        </PageHeaderAmount>
        <PageHeaderDescription className="text-callout mt-0 tabular-nums">
          your share of {formatCurrencyWithCode(totalInBase, baseCurrency)} ·{" "}
          {countExpenses(details.expenses.length)}
        </PageHeaderDescription>
      </PageHeader>
      <Actions chatId={chatId} snapshotId={snapshotId} />
      <Breakdown chatId={chatId} aggregations={aggregations} />
      <div className="mx-(--page-x) mb-4 grid">
        <DeleteTransactionButton
          title="Delete Snapshot?"
          description="This only removes the snapshot. Its expenses stay."
          done="Snapshot deleted"
          failed="Could not delete the snapshot. Please try again later."
          disabled={saving}
          onDelete={() => {
            goToList(true);
            return remove(details);
          }}
        />
      </div>
    </TelegramScreen>
  );
};
