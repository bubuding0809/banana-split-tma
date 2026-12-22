import { type ReactNode, useId, useMemo, useRef, useState } from "react";
import {
  CalendarArrowUpIcon,
  ChevronsUpDownIcon,
  PlusIcon,
} from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellContent,
  CellControl,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import { category, fmt } from "./data";
import { NativeButtons, type Params, useNav } from "./shell";
import {
  addSnapshot,
  ALL,
  dayFull,
  dayOrdinal,
  findSnapshot,
  isEmpty,
  monthFull,
  setReopen,
  type SnapExpense,
  spent,
  updateSnapshot,
} from "./snapshot-data";

const relation = (e: SnapExpense) => {
  if (e.payer === "me") {
    const lent = e.amount - (e.share ?? 0);
    return lent > 0
      ? { text: fmt(lent, e.currency), note: "Lent", tone: "text-success" }
      : { text: "✅", note: "Even" };
  }
  if (e.share === null)
    return { text: "~", note: "Unrelated", tone: "text-muted-foreground" };
  return e.share > 0
    ? {
        text: fmt(e.share, e.currency),
        note: "Borrowed",
        tone: "text-destructive",
      }
    : { text: "✅", note: "Even" };
};

const MONTHS = [...new Set(ALL.map((e) => monthFull(e.iso)))].map((month) => ({
  month,
  days: [
    ...new Set(ALL.filter((e) => monthFull(e.iso) === month).map((e) => e.iso)),
  ],
}));

const JumpDrawer = ({
  open,
  onOpenChange,
  onPick,
  onClosed,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onPick: (iso: string) => void;
  onClosed: () => void;
}) => (
  <Drawer
    open={open}
    onOpenChange={onOpenChange}
    onOpenChangeComplete={(isOpen) => !isOpen && onClosed()}
  >
    <DrawerContent>
      <DrawerHeader>
        <DrawerTitle>Jump to date</DrawerTitle>
      </DrawerHeader>
      <DrawerBody>
        <Section>
          <SectionHeader>Choose via a month</SectionHeader>
          <SectionContent>
            {MONTHS.map(({ month, days }) => (
              <DropdownMenu key={month}>
                <Cell
                  render={
                    <DropdownMenuTrigger
                      aria-label={`${month}, ${days.length} dates`}
                    />
                  }
                >
                  <CellContent>
                    <CellTitle>{month}</CellTitle>
                  </CellContent>
                  <CellAction>
                    <Badge>{days.length}</Badge>
                    <ChevronsUpDownIcon className="size-4" />
                  </CellAction>
                </Cell>
                <DropdownMenuContent>
                  {days.map((iso) => (
                    <DropdownMenuItem key={iso} onClick={() => onPick(iso)}>
                      {dayFull(iso)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          </SectionContent>
        </Section>
      </DrawerBody>
    </DrawerContent>
  </Drawer>
);

const ExpensePicker = ({
  picked,
  onChange,
}: {
  picked: string[];
  onChange: (ids: string[]) => void;
}) => {
  const [jump, setJump] = useState(false);
  const [lit, setLit] = useState<string | null>(null);
  const target = useRef<string | null>(null);
  const list = useRef<HTMLDivElement>(null);
  const every = ALL.every((e) => picked.includes(e.id));

  // The page cannot scroll while the drawer locks it, so this waits for the close.
  const goToTarget = () => {
    const iso = target.current;
    target.current = null;
    if (!iso) return;
    setLit(iso);
    setTimeout(
      () => setLit((current) => (current === iso ? null : current)),
      2400
    );
    list.current
      ?.querySelector(`[data-day="${iso}"]`)
      ?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <SectionContent ref={list}>
      <Cell tone="primary" render={<label />}>
        <CellMedia>
          <Checkbox
            aria-label="Select all expenses"
            checked={every}
            indeterminate={picked.length > 0 && !every}
            onCheckedChange={() => onChange(every ? [] : ALL.map((e) => e.id))}
          />
        </CellMedia>
        <CellContent>
          <CellTitle>Select all expenses</CellTitle>
        </CellContent>
      </Cell>
      <Cell
        tone="primary"
        render={<button type="button" onClick={() => setJump(true)} />}
      >
        <CellMedia>
          <CalendarArrowUpIcon strokeWidth={1.8} />
        </CellMedia>
        <CellContent>
          <CellTitle>Jump to date</CellTitle>
        </CellContent>
      </Cell>
      {ALL.map((e) => {
        const { text, note, tone } = relation(e);
        const checked = picked.includes(e.id);
        return (
          <Cell
            key={e.id}
            data-day={e.iso}
            data-lit={lit === e.iso || undefined}
            selected={checked}
            className={cn("scroll-mt-36", lit === e.iso && "bg-primary/30")}
            render={<label />}
          >
            <CellControl>
              <Checkbox
                aria-label={e.title}
                checked={checked}
                onCheckedChange={(on) =>
                  onChange(
                    on ? [...picked, e.id] : picked.filter((id) => id !== e.id)
                  )
                }
              />
            </CellControl>
            <CellMedia variant="avatar" className="self-center">
              <EmojiTile>{category(e.cat).emoji}</EmojiTile>
            </CellMedia>
            <CellContent>
              <CellTitle wrap className="font-semibold">
                {e.title}
              </CellTitle>
              <CellDescription
                className={
                  e.payer === "me" ? "text-primary" : "text-foreground"
                }
              >
                {spent(e)}
              </CellDescription>
              <CellCaption>{dayOrdinal(e.iso)}</CellCaption>
            </CellContent>
            <CellAside>
              <span className={tone}>{text}</span>
              <CellCaption>{note}</CellCaption>
            </CellAside>
          </Cell>
        );
      })}
      <JumpDrawer
        open={jump}
        onOpenChange={setJump}
        onPick={(iso) => {
          target.current = iso;
          setJump(false);
        }}
        onClosed={goToTarget}
      />
    </SectionContent>
  );
};

const NoExpenses = ({
  children,
  action,
}: {
  children: string;
  action?: ReactNode;
}) => (
  <SectionContent>
    <Empty>
      <EmptyMedia>🧾</EmptyMedia>
      <EmptyTitle>No expenses found</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
      {action && <EmptyContent>{action}</EmptyContent>}
    </Empty>
  </SectionContent>
);

const Form = ({
  titleHeader,
  submit,
  initial,
  empty,
  onSubmit,
}: {
  titleHeader: string;
  submit: string;
  initial: { title: string; ids: string[] };
  /** Shown instead of the picker when the chat has no expenses. */
  empty: ReactNode;
  onSubmit: (title: string, ids: string[]) => void;
}) => {
  const nav = useNav();
  const errorId = useId();
  const [title, setTitle] = useState(initial.title);
  const [ids, setIds] = useState(initial.ids);
  const [touched, setTouched] = useState(false);
  const titleError = !title
    ? "Title is required"
    : title.length > 255
      ? "Title too long"
      : null;
  const idsError = ids.length
    ? null
    : "Select at least one expense to include in the snapshot";
  const showTitleError = touched && titleError !== null;

  const save = () => {
    if (titleError || idsError) {
      setTouched(true);
      scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    onSubmit(title, ids);
    setReopen(null);
    nav.back();
  };

  return (
    <>
      <Section>
        <SectionHeader>{titleHeader}</SectionHeader>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              autoFocus
              name="title"
              aria-label={titleHeader}
              aria-invalid={showTitleError}
              aria-describedby={showTitleError ? errorId : undefined}
              placeholder="e.g. Staycay in Melbourne"
              value={title}
              onValueChange={setTitle}
            />
          </Cell>
        </SectionContent>
        {showTitleError && (
          <SectionFooter id={errorId} className="text-destructive">
            {titleError}
          </SectionFooter>
        )}
      </Section>
      <Section>
        <SectionHeader className="flex-col gap-1">
          Include expenses
          {touched && idsError && !empty && (
            <span className="text-destructive">{idsError}</span>
          )}
        </SectionHeader>
        {empty ?? <ExpensePicker picked={ids} onChange={setIds} />}
      </Section>
      <NativeButtons>
        <Button onClick={save}>{submit}</Button>
      </NativeButtons>
    </>
  );
};

export const CreateSnapshot = ({ params }: { params: Params }) => {
  const nav = useNav();
  return (
    <Form
      titleHeader="Give your snapshot a title"
      submit="Create Snapshot"
      initial={{ title: "", ids: [] }}
      empty={
        isEmpty(params) ? (
          <NoExpenses
            action={
              <Button onClick={() => nav.push("add-expense")}>
                <PlusIcon className="size-5" />
                Add Expense
              </Button>
            }
          >
            Go and create some first
          </NoExpenses>
        ) : null
      }
      onSubmit={addSnapshot}
    />
  );
};

export const EditSnapshot = ({ params }: { params: Params }) => {
  const snap = useMemo(() => findSnapshot(params.id), [params.id]);
  return (
    <Form
      titleHeader="Snapshot title"
      submit="Update Snapshot"
      initial={{ title: snap.title, ids: snap.expenseIds }}
      empty={
        isEmpty(params) ? (
          <NoExpenses>
            This chat has no expenses to include in the snapshot
          </NoExpenses>
        ) : null
      }
      onSubmit={(title, expenseIds) =>
        updateSnapshot({ ...snap, title, expenseIds })
      }
    />
  );
};
