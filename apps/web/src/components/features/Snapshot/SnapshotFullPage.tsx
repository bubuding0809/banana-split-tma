import { getRouteApi } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { format } from "date-fns";
import { BarChart } from "@repo/ui/components/bar-chart";
import {
  PageHeader,
  PageHeaderAmount,
  PageHeaderDescription,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { formatExpenseDate, formatSnapshotDateRange } from "@/utils/date";
import { formatCurrencyWithCode, sumDecimals } from "@/utils/financial";
import type {
  CategoryGroup,
  SnapshotAggregations,
} from "./aggregations/computeSnapshotAggregations";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import {
  countExpenses,
  EmptySection,
  SnapshotError,
  SnapshotExpenseCell,
  SNAPSHOT_TITLES,
} from "./SnapshotParts";

export const SNAPSHOT_VIEWS = ["cat", "date"] as const;
type SnapshotView = (typeof SNAPSHOT_VIEWS)[number];

const routeApi = getRouteApi("/_tma/chat/$chatId_/snapshots_/$snapshotId");
const TOP_CATEGORIES = 8;

interface Bar {
  key: string;
  label: string;
  value: number;
  count: number;
}

const toCategoryBars = (groups: CategoryGroup[]): Bar[] => {
  const rest = groups.slice(TOP_CATEGORIES);
  const bars = groups.slice(0, TOP_CATEGORIES).map((group) => ({
    key: group.key,
    label: `${group.emoji} ${group.title}`,
    value: group.totalInBase,
    count: group.items.length,
  }));
  if (rest.length > 0)
    bars.push({
      key: "__more__",
      label: `➕ ${rest.length} more`,
      value: sumDecimals(rest.map((group) => group.totalInBase)).toNumber(),
      count: rest.flatMap((group) => group.items).length,
    });
  return bars;
};

const Charts = ({ aggregations }: { aggregations: SnapshotAggregations }) => {
  const userId = useSignal(initData.user)?.id;
  const { view = "cat" } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const { baseCurrency, byCategory, byDate, userShareInBase } = aggregations;
  const money = (value: number) => formatCurrencyWithCode(value, baseCurrency);

  if (byCategory.length === 0)
    return (
      <EmptySection
        media="🤷"
        description="You have no share in these expenses, so there is nothing to chart."
      />
    );

  const views = [
    {
      id: "cat",
      tab: "📋 Category",
      name: "category",
      orientation: "horizontal",
      bars: toCategoryBars(byCategory),
      groups: byCategory,
    },
    {
      id: "date",
      tab: "📅 Date",
      name: "date",
      orientation: "vertical",
      bars: byDate.map((group) => ({
        key: group.key,
        label: format(group.date, "d MMM"),
        value: group.totalInBase,
        count: group.items.length,
      })),
      // The list matches the shared message: newest day first.
      groups: byDate
        .map((group) => ({
          ...group,
          emoji: "📅",
          title: formatExpenseDate(group.date),
        }))
        .reverse(),
    },
  ] as const;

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
      <div className="bg-background sticky top-[calc(var(--inset-top,0px)-16px)] z-20 -mt-4 mb-1 px-4 pb-3 pt-6">
        <TabsList aria-label="Group by">
          {views.map(({ id, tab }) => (
            <TabsTrigger key={id} value={id} className="flex-1">
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      {views.map(({ id, name, orientation, bars, groups }) => (
        <TabsContent key={id} value={id}>
          <Section>
            <SectionHeader>By {name} · your share</SectionHeader>
            <SectionContent>
              <BarChart
                aria-label={`Your share by ${name}`}
                orientation={orientation}
                data={bars}
                formatValue={money}
                getDetail={({ value, count }) =>
                  `${countExpenses(count)} · ${Math.round((value / userShareInBase) * 100)}% of total`
                }
              />
            </SectionContent>
          </Section>
          {groups.map(({ key, emoji, title, items, totalInBase }) => (
            <Section key={key}>
              <SectionHeader variant="title">
                <span className="flex min-w-0 gap-1.5">
                  <span aria-hidden>{emoji}</span>
                  <span className="truncate">{title}</span>
                  <span className="text-muted-foreground flex-none font-normal">
                    · {items.length}
                  </span>
                </span>
                <span className="tabular-nums">{money(totalInBase)}</span>
              </SectionHeader>
              <SectionContent>
                {items.map((item) => (
                  <SnapshotExpenseCell
                    key={item.id}
                    emoji={item.categoryEmoji}
                    description={item.description}
                    payerName={
                      item.payerId === userId ? "You" : item.payer.firstName
                    }
                    amount={item.amountInBase}
                    share={item.userShareInBase}
                    currency={baseCurrency}
                    date={id === "date" ? undefined : item.date}
                  />
                ))}
              </SectionContent>
            </Section>
          ))}
        </TabsContent>
      ))}
    </Tabs>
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

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    navigate({
      to: "/chat/$chatId/snapshots",
      params: { chatId: String(chatId) },
      // Opens the details again. They would only repeat an error.
      search: {
        title: SNAPSHOT_TITLES.list,
        ...(status !== "error" && { snapshotId }),
      },
    });
  });

  if (status === "error")
    return (
      <TelegramScreen>
        <SnapshotError error={error} onRetry={retry} />
      </TelegramScreen>
    );
  if (!aggregations)
    return <LoadingScreen>Loading your snapshot...</LoadingScreen>;

  const { details, dateRange, baseCurrency, userShareInBase } = aggregations;
  return (
    <TelegramScreen>
      <PageHeader>
        <PageHeaderTitle size="sm">{details.title}</PageHeaderTitle>
        <PageHeaderDescription className="text-callout mt-0">
          {dateRange
            ? formatSnapshotDateRange(dateRange.earliest, dateRange.latest)
            : "No expenses"}
        </PageHeaderDescription>
        <PageHeaderAmount className="text-destructive">
          {formatCurrencyWithCode(userShareInBase, baseCurrency)}
        </PageHeaderAmount>
        <PageHeaderDescription className="text-callout mt-0">
          {countExpenses(details.expenses.length)}
        </PageHeaderDescription>
      </PageHeader>
      <Charts aggregations={aggregations} />
    </TelegramScreen>
  );
};
