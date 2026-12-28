import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";
import { useEffect, useState } from "react";
import {
  ApertureIcon,
  BarChart3Icon,
  PencilIcon,
  PlusIcon,
  SendIcon,
} from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@repo/ui/components/alert-dialog";
import { BarChart } from "@repo/ui/components/bar-chart";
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
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
} from "@repo/ui/components/empty";
import { IconTile } from "@repo/ui/components/icon-tile";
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
import { Separator } from "@repo/ui/components/separator";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";
import { category, fmt } from "./data";
import { type Area, type Params, useNav } from "./shell";
import {
  BASE,
  type Bucket,
  dayFull,
  dayShort,
  findSnapshot,
  isEmpty,
  removeSnapshot,
  setReopen,
  shareInBase,
  type SnapExpense,
  type Snapshot,
  spent,
  sum,
  summarize,
  takeReopen,
  useSnapshots,
} from "./snapshot-data";
import { CreateSnapshot, EditSnapshot } from "./snapshot-form";

const money = (value: number) => fmt(value, BASE);

const SummaryCell = ({
  snap,
  onClick,
}: {
  snap: Snapshot;
  onClick?: () => void;
}) => {
  const { range, total, count } = summarize(snap);
  return (
    <Cell
      className="py-[9px]"
      render={onClick && <button type="button" onClick={onClick} />}
    >
      <CellContent>
        <CellTitle className="font-semibold">{snap.title}</CellTitle>
        <CellCaption>{onClick ? range.list : range.short}</CellCaption>
      </CellContent>
      <CellAside>
        <span className="text-destructive">{money(total)}</span>
        <CellCaption>{count}</CellCaption>
      </CellAside>
    </Cell>
  );
};

const Snapshots = ({ params }: { params: Params }) => {
  const { push, open } = useNav();
  const snapshots = useSnapshots();
  useEffect(() => {
    const id = takeReopen();
    if (id) open("snapshot-details", { id, fromList: true });
  }, [open]);

  if (isEmpty(params) || snapshots.length === 0)
    return (
      <Section>
        <SectionContent>
          <Cell>
            <CellMedia>
              <IconTile color="red">
                <ApertureIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Snapshots</CellTitle>
            </CellContent>
          </Cell>
          <Separator className="ml-[60px] mr-4" />
          <Empty>
            <EmptyMedia>📸</EmptyMedia>
            <EmptyDescription>
              Create snapshots of your expenses to see how much you spent
            </EmptyDescription>
            <EmptyContent>
              <Button onClick={() => push("create-snapshot")}>
                <PlusIcon className="size-5" />
                Add Snapshot
              </Button>
            </EmptyContent>
          </Empty>
        </SectionContent>
      </Section>
    );

  return (
    <Section>
      <SectionContent>
        <Cell
          tone="primary"
          render={
            <button type="button" onClick={() => push("create-snapshot")} />
          }
        >
          <CellMedia>
            <PlusIcon />
          </CellMedia>
          <CellContent>
            <CellTitle>Add Snapshots</CellTitle>
          </CellContent>
        </Cell>
        {snapshots.map((snap) => (
          <SummaryCell
            key={snap.id}
            snap={snap}
            onClick={() =>
              open("snapshot-details", { id: snap.id, fromList: true })
            }
          />
        ))}
      </SectionContent>
    </Section>
  );
};

const ExpenseCell = ({
  expense,
  inBase,
}: {
  expense: SnapExpense;
  inBase?: boolean;
}) => (
  <Cell>
    <CellMedia variant="avatar">
      <EmojiTile>{category(expense.cat).emoji}</EmojiTile>
    </CellMedia>
    <CellContent>
      <CellTitle className="wrap-anywhere whitespace-normal font-semibold">
        {expense.title}
      </CellTitle>
      <CellDescription className="text-foreground">
        {spent(expense, inBase)}
      </CellDescription>
      <CellCaption>{dayFull(expense.iso)}</CellCaption>
    </CellContent>
    <CellAside>
      {expense.share === null ? (
        <span className="text-muted-foreground">~</span>
      ) : (
        <span className="text-destructive">
          {inBase
            ? money(shareInBase(expense))
            : fmt(expense.share, expense.currency)}
        </span>
      )}
      <CellCaption>
        {expense.share === null ? "Unrelated" : "Share"}
      </CellCaption>
    </CellAside>
  </Cell>
);

const Buckets = ({ buckets }: { buckets: Bucket[] }) =>
  buckets.map(({ key, emoji, title, items, total }) => (
    <Section key={key}>
      <SectionHeader variant="title">
        <span className="flex min-w-0 gap-1.5">
          <span aria-hidden>{emoji}</span>
          <span className="truncate">{title}</span>
          <span className="text-muted-foreground flex-none font-normal">
            · {items.length}
          </span>
        </span>
        <span className="tabular-nums">{money(total)}</span>
      </SectionHeader>
      <SectionContent>
        {items.map((expense) => (
          <ExpenseCell key={expense.id} expense={expense} inBase />
        ))}
      </SectionContent>
    </Section>
  ));

const TOP_CATEGORIES = 8;

const SnapshotPage = ({ params }: { params: Params }) => {
  const [snap] = useState(() => findSnapshot(params.id));
  const [view, setView] = useState(
    params.view === "date" ? "date" : "category"
  );
  const { range, total, count, byCategory, byDate } = summarize(snap);

  const rest = byCategory.slice(TOP_CATEGORIES);
  const categoryBars = byCategory.slice(0, TOP_CATEGORIES).map((bucket) => ({
    key: bucket.key,
    label: `${bucket.emoji} ${bucket.title}`,
    value: bucket.total,
    count: bucket.items.length,
  }));
  if (rest.length)
    categoryBars.push({
      key: "more",
      label: `➕ ${rest.length} more`,
      value: sum(rest.map((bucket) => bucket.total)),
      count: rest.flatMap((bucket) => bucket.items).length,
    });
  const dateBars = byDate.map((bucket) => ({
    key: bucket.key,
    label: dayShort(bucket.key),
    value: bucket.total,
    count: bucket.items.length,
  }));
  const detail = (bar: { value: number; count: number }) =>
    `${bar.count} ${bar.count === 1 ? "expense" : "expenses"} · ${Math.round((bar.value / total) * 100)}% of total`;

  return (
    <>
      <PageHeader>
        <PageHeaderTitle size="sm">{snap.title}</PageHeaderTitle>
        <PageHeaderDescription className="text-callout mt-0">
          {range.short}
        </PageHeaderDescription>
        <PageHeaderAmount className="text-destructive">
          {money(total)}
        </PageHeaderAmount>
        <PageHeaderDescription className="text-callout mt-0">
          {count}
        </PageHeaderDescription>
      </PageHeader>
      <Tabs value={view} onValueChange={(value) => setView(String(value))}>
        <TabsList className="mx-(--page-x) mb-4" aria-label="Group by">
          <TabsTrigger value="category">📋 Category</TabsTrigger>
          <TabsTrigger value="date">📅 Date</TabsTrigger>
        </TabsList>
        <TabsContent value="category">
          <Section>
            <SectionHeader>By category · your share</SectionHeader>
            <SectionContent>
              <BarChart
                aria-label="Your share by category"
                data={categoryBars}
                formatValue={money}
                getDetail={detail}
              />
            </SectionContent>
          </Section>
          <Buckets buckets={byCategory} />
        </TabsContent>
        <TabsContent value="date">
          <Section>
            <SectionHeader>By date · your share</SectionHeader>
            <SectionContent>
              <BarChart
                aria-label="Your share by date"
                orientation="vertical"
                data={dateBars}
                formatValue={money}
                getDetail={detail}
              />
            </SectionContent>
          </Section>
          <Buckets buckets={[...byDate].reverse()} />
        </TabsContent>
      </Tabs>
    </>
  );
};

const Details = ({ params, close }: { params: Params; close: () => void }) => {
  const [snap] = useState(() => findSnapshot(params.id));
  const [asking, setAsking] = useState<"share" | "delete" | null>(null);
  const { push } = useNav();
  const snackbar = useSnackbar();

  const leaveFor = (screen: string) => {
    setReopen(params.fromList ? snap.id : null);
    close();
    push(screen, { id: snap.id });
  };
  const onAlertChange = (open: boolean) => !open && setAsking(null);

  const actions = [
    { title: "Charts", Icon: BarChart3Icon, run: () => leaveFor("snapshot") },
    { title: "Share", Icon: SendIcon, run: () => setAsking("share") },
    { title: "Edit", Icon: PencilIcon, run: () => leaveFor("edit-snapshot") },
  ];

  return (
    <>
      <DrawerBody>
        <Section className="mb-3">
          <SectionContent>
            <SummaryCell snap={snap} />
          </SectionContent>
        </Section>
        <ActionBar>
          {actions.map(({ title, Icon, run }) => (
            <ActionBarItem key={title} onClick={run}>
              <Icon />
              {title}
            </ActionBarItem>
          ))}
        </ActionBar>
        <Section>
          <SectionHeader>Included Expenses</SectionHeader>
          <SectionContent>
            {summarize(snap)
              .items.filter(({ share }) => share !== null)
              .map((expense) => (
                <ExpenseCell key={expense.id} expense={expense} />
              ))}
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button
          variant="destructive-secondary"
          onClick={() => setAsking("delete")}
        >
          Delete
        </Button>
      </DrawerFooter>
      <AlertDialog open={asking === "share"} onOpenChange={onAlertChange}>
        <AlertDialogContent>
          <AlertDialogTitle>Share Snapshot</AlertDialogTitle>
          <AlertDialogDescription>
            Share this snapshot to the group chat?
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                close();
                snackbar.show({ title: "Snapshot shared successfully!" });
              }}
            >
              Share
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={asking === "delete"} onOpenChange={onAlertChange}>
        <AlertDialogContent>
          <AlertDialogTitle>Delete Snapshot?</AlertDialogTitle>
          <AlertDialogDescription>
            This action cannot be undone. The snapshot will be permanently
            removed.
          </AlertDialogDescription>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                removeSnapshot(snap.id);
                close();
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};

const DIR = "components/features/Snapshot";

export const area: Area = {
  title: "Snapshots",
  screens: [
    {
      id: "snapshots",
      title: "Snapshots",
      source: `${DIR}/SnapshotPage.tsx`,
      Component: Snapshots,
    },
    {
      id: "snapshot",
      title: "Snapshot",
      source: `${DIR}/SnapshotFullPage.tsx`,
      plain: true,
      Component: SnapshotPage,
    },
    {
      id: "create-snapshot",
      title: "Create Snapshot",
      source: `${DIR}/CreateSnapshotPage.tsx`,
      Component: CreateSnapshot,
    },
    {
      id: "edit-snapshot",
      title: "Edit Snapshot",
      source: `${DIR}/EditSnapshotPage.tsx`,
      Component: EditSnapshot,
    },
  ],
  drawers: [
    {
      id: "snapshot-details",
      title: "Snapshot Details",
      source: `${DIR}/SnapshotDetailsModal.tsx`,
      Component: Details,
    },
  ],
};
