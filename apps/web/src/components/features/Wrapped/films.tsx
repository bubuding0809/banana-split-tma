import { type ReactNode, useEffect, useRef, useState } from "react";
import { format } from "date-fns";
import {
  Aperture,
  BarChart3,
  Calendar,
  DollarSign,
  Equal,
  CalendarArrowUp,
  CalendarOff,
  Check,
  ChevronUp,
  Pencil,
  Pizza,
  Plus,
  Repeat,
  Send,
  WandSparkles,
  X,
} from "lucide-react";
import type { NewFeature } from "@repo/wrapped";
import type { BananaName } from "@repo/wrapped/Banana";
import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";
import { AmountInput } from "@repo/ui/components/amount-input";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { BarChart } from "@repo/ui/components/bar-chart";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellControl,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  OptionCard,
  OptionCardDescription,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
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
import { Steps } from "@repo/ui/components/steps";
import { Switch } from "@repo/ui/components/switch";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { Tile, TileGrid, TileMedia, TileTitle } from "@repo/ui/components/tile";
import { cn } from "@repo/ui/lib/utils";
import {
  BalanceRow,
  BalanceSection,
  ProfileRow,
  ViewTabs,
} from "@/components/features/Chat/ChatPageParts";
import BalanceAmount from "@/components/features/Chat/BalanceAmount";
import BalanceSplitBar from "@/components/features/Chat/BalanceSplitBar";
import {
  RelationAside,
  RowDetails,
} from "@/components/features/Chat/ExpenseRowParts";
import TransactionRow from "@/components/features/Chat/TransactionRow";
import {
  PRESET_LABEL,
  type RecurrencePreset,
} from "@/components/features/Expense/recurrencePresets";
import AppLogo from "@/components/features/Settings/AppLogo";
import {
  BananaToApp,
  CLAUDE_PITCH,
} from "@/components/features/Settings/ConnectClaudeSheet";
import {
  EmptySection,
  SnapshotExpenseCell,
} from "@/components/features/Snapshot/SnapshotParts";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { formatExpenseDate, formatExpenseDateCompact } from "@/utils/date";
import { formatCurrencyWithCode } from "@/utils/financial";

/** One moment of a film. The screen gets its number. */
interface Step {
  ms: number;
  /** The `data-at` that the finger goes to. It presses at the end. */
  tap?: string;
  /** The `data-at` that the camera goes to, instead of what is tapped. */
  look?: string;
  /** Until then the finger stays away and the camera does not move to it. */
  fromMs?: number;
  zoom?: number;
  /** Shows the whole phone. */
  far?: boolean;
  /** Goes from one `data-at` to another. */
  fly?: { from: string; to: string; what: ReactNode };
}

interface Film {
  banana: BananaName;
  /** Starts again after the last. */
  steps: Step[];
  Screen: (props: { step: number }) => ReactNode;
}

const none = () => {};
const sgd = (amount: number) => formatCurrencyWithCode(amount, "SGD");

// * Parts of a screen ===========================================================

/** One screen on top of the other, as when the app goes to the next. */
const Page = ({
  shown,
  title,
  children,
}: {
  shown: boolean;
  title: string;
  children: ReactNode;
}) => (
  <div
    className="film-page bg-background"
    style={{ translate: shown ? "0" : "105%" }}
  >
    <p className="text-callout pb-4 text-center font-semibold">{title}</p>
    {children}
  </div>
);

/** Looks like the app's drawer, but stays inside the phone. */
const Sheet = ({
  open,
  title,
  children,
}: {
  open: boolean;
  title: string;
  children: ReactNode;
}) => (
  <>
    <div
      className="film-scrim"
      style={{ opacity: open ? "var(--scrim)" : 0 }}
    />
    <div
      className="film-sheet bg-drawer rounded-t-sheet"
      style={{ translate: open ? "0 0" : "0 110%" }}
    >
      <div className="bg-chevron mx-auto mt-[5px] h-[5px] w-9 rounded-full" />
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pb-4 pt-1.5">
        <Button variant="glass" size="icon" tabIndex={-1}>
          <X className="size-[22px]" />
        </Button>
        <span className="text-body font-semibold">{title}</span>
      </div>
      {children}
    </div>
  </>
);

/** Room for a row that comes or goes. */
const Fold = ({ open, children }: { open: boolean; children: ReactNode }) => (
  <div
    className="film-fold"
    style={{ gridTemplateRows: open ? "1fr" : "0fr", opacity: open ? 1 : 0 }}
  >
    <div>{children}</div>
  </div>
);

/** The part of a `data-at` that the finger lands on. */
const Aim = ({ children }: { children: ReactNode }) => (
  <span data-aim className="inline-block">
    {children}
  </span>
);

const Person = ({ name }: { name: string }) => (
  <Avatar>
    <AvatarFallback seed={name}>{name.slice(0, 1)}</AvatarFallback>
  </Avatar>
);

const COUNT_MS = 650;
/** Counts to a new amount. */
const useCount = (to: number) => {
  const [shown, setShown] = useState(to);
  const now = useRef(to);
  useEffect(() => {
    const from = now.current;
    if (from === to) return;
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(time) {
      const part = Math.min(1, Math.max(0, (time - start) / COUNT_MS));
      now.current =
        part === 1 ? to : from + (to - from) * (1 - (1 - part) ** 3);
      setShown(now.current);
      if (part < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return shown;
};

interface Entry {
  emoji: string;
  what: string;
  amount: number;
  /** Day and month of 2026. */
  on: [day: number, month: number];
  payer?: string;
  /** With whom it is split. Nobody for a personal one. */
  parts?: number;
}

const dateOf = ([day, month]: Entry["on"]) => new Date(2026, month - 1, day);
const ME = 1;
const expenseOf = ({ amount, payer, parts = 1 }: Entry) => ({
  currency: "SGD",
  payerId: payer ? 2 : ME,
  shares: Array.from({ length: parts }, (_, index) => ({
    userId: index + 1,
    amount: amount / parts,
  })),
});

/** A row of the transaction list. */
const EntryRow = ({
  entry,
  separator = false,
  sameDay = false,
  recurring,
  flash = false,
}: {
  entry: Entry;
  separator?: boolean;
  sameDay?: boolean;
  recurring?: boolean;
  flash?: boolean;
}) => (
  <TransactionRow
    sortBy="date"
    sameDay={sameDay}
    separator={separator}
    selected={false}
    flash={flash}
    onOpen={none}
    transaction={{ date: dateOf(entry.on), createdAt: dateOf(entry.on) }}
    recurring={recurring}
    media={<EmojiTile>{entry.emoji}</EmojiTile>}
    title={entry.what}
    description={entry.payer ?? "You"}
    amount={sgd(entry.amount)}
    aside={<RelationAside expense={expenseOf(entry)} userId={ME} />}
  />
);

const monthOf = (entry: Entry) => format(dateOf(entry.on), "MMMM yyyy");

// * Your own page ===============================================================

const KOPI: Entry = {
  emoji: "🍜",
  what: "Kopi and toast",
  amount: 5.2,
  on: [18, 12],
};
const MINE: Entry[] = [
  { emoji: "🚕", what: "Bus 36", amount: 1.8, on: [18, 12] },
  { emoji: "🛍️", what: "Haircut", amount: 28, on: [14, 12] },
];
const MINE_TOTAL = 29.8;

/** Types it, one letter after the other. */
const useTyped = (text: string, typing: boolean, afterMs: number) => {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!typing) return;
    let timer = setTimeout(function next() {
      setCount((typed) => typed + 1);
      timer = setTimeout(next, 65);
    }, afterMs);
    return () => {
      clearTimeout(timer);
      setCount(0);
    };
  }, [typing, afterMs]);
  return text.slice(0, count);
};

/** Telegram's own button, under the app. */
const TelegramButton = ({
  at,
  save = false,
  children,
}: {
  at: string;
  save?: boolean;
  children: ReactNode;
}) => (
  <div className="bg-background absolute inset-x-0 bottom-0 p-4 pb-6">
    <div
      data-at={at}
      className={cn(
        "text-body h-[50px] rounded-full text-center font-semibold leading-[50px] text-white",
        save ? "bg-[#00a86b]" : "bg-primary"
      )}
    >
      {children}
    </div>
  </div>
);

const PersonalScreen = ({ step }: { step: number }) => {
  const mine = step >= 2;
  const adding = step === 3 || step === 4;
  const added = step >= 5;
  const amount = useTyped("5.20", step === 3, 500);
  const what = useTyped(KOPI.what, step === 3, 850);
  const total = useCount(added ? MINE_TOTAL + KOPI.amount : MINE_TOTAL);
  return (
    <>
      <Page shown title="🙂 You">
        <div className="mx-4 mb-4 grid">
          <Button data-at="add" tabIndex={-1}>
            <Plus className="size-[22px]" strokeWidth={2.4} />
            Add expense
          </Button>
        </div>
        <div className="relative">
          <ViewTabs
            ref={none}
            value={mine ? "personal" : "groups"}
            tabs={[
              { value: "groups", label: "People" },
              { value: "personal", label: "Personal" },
            ]}
            onSelect={none}
          />
          <span
            data-at="tab"
            className="absolute right-4 top-1 h-10 w-[calc(50%-16px)]"
          />
        </div>
        {mine ? (
          <div data-at="rows">
            <SectionHeader variant="title" className="mx-4 pt-2">
              {monthOf(KOPI)}
            </SectionHeader>
            <Section>
              <SectionContent className="film-pop">
                <Fold open={added}>
                  <div className={added ? "film-pop" : undefined}>
                    <EntryRow entry={KOPI} flash={step === 5} />
                  </div>
                </Fold>
                {MINE.map((entry, index) => (
                  <div
                    key={entry.what}
                    className="film-pop"
                    style={{ animationDelay: `${0.08 + index * 0.09}s` }}
                  >
                    <EntryRow
                      entry={entry}
                      separator={index > 0 || added}
                      sameDay={index === 0 && added}
                    />
                  </div>
                ))}
              </SectionContent>
            </Section>
          </div>
        ) : (
          <People owed={51} />
        )}
        {mine && (
          <div
            className="film-rise glass-popover rounded-card text-body absolute inset-x-4 bottom-5 flex h-12 items-center gap-3 px-[18px]"
            style={{ animationDelay: "0.35s" }}
          >
            <span className="text-callout font-semibold">Dec 2026</span>
            <Separator orientation="vertical" className="h-5 self-center" />
            <span className="text-footnote text-muted-foreground flex-1 font-medium">
              All
            </span>
            <span className="text-destructive font-semibold">{sgd(total)}</span>
            <ChevronUp className="text-muted-foreground -ml-1.5 size-[18px]" />
          </div>
        )}
      </Page>
      <AddExpense
        shown={adding}
        on={KOPI.on}
        scrolled={0}
        amount={step === 4 ? "5.20" : amount}
        what={step === 4 ? KOPI.what : what}
        repeat="NONE"
      />
      {/* Who paid comes in between. It is always you here, so it is left out. */}
      <Page shown={step === 4} title="+ Add expense">
        <ExpenseSteps current={2} />
        <Section>
          <SectionHeader>Split by?</SectionHeader>
          <OptionCardGroup value="EQUAL">
            <OptionCard value="EQUAL" tabIndex={-1}>
              <Equal />
              <OptionCardTitle>Equal</OptionCardTitle>
              <OptionCardDescription>Split equally</OptionCardDescription>
            </OptionCard>
            <OptionCard value="SHARES" tabIndex={-1}>
              <Pizza />
              <OptionCardTitle>Shares</OptionCardTitle>
              <OptionCardDescription>Split by shares</OptionCardDescription>
            </OptionCard>
            <OptionCard value="EXACT" tabIndex={-1}>
              <DollarSign />
              <OptionCardTitle>Exact</OptionCardTitle>
              <OptionCardDescription>Split precisely</OptionCardDescription>
            </OptionCard>
          </OptionCardGroup>
        </Section>
        <Section>
          <SectionHeader>Who is involved?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <Person name="You" />
              </CellMedia>
              <CellContent>
                <CellTitle>You</CellTitle>
                <CellCaption>{sgd(KOPI.amount)}</CellCaption>
              </CellContent>
              <CellAction>
                <Checkbox checked tabIndex={-1} />
              </CellAction>
            </Cell>
          </SectionContent>
        </Section>
      </Page>
      <div className="film-page" style={{ translate: adding ? "0" : "105%" }}>
        {step === 4 ? (
          <TelegramButton at="save" save>
            Save 🚀
          </TelegramButton>
        ) : (
          <TelegramButton at="next">Next »</TelegramButton>
        )}
      </div>
    </>
  );
};

const personal: Film = {
  banana: "hugging",
  steps: [
    { ms: 1100, far: true },
    { ms: 1100, tap: "tab" },
    { ms: 1500, tap: "add" },
    { ms: 2900, tap: "next", zoom: 1, fromMs: 1700 },
    { ms: 1500, tap: "save", zoom: 1 },
    { ms: 1600, look: "rows" },
    { ms: 1800, look: "rows", zoom: 1 },
  ],
  Screen: PersonalScreen,
};

/** The "People" tab, with one friend who owes you, or nobody. */
const People = ({ owed }: { owed: number }) => {
  const amount = useCount(owed);
  return (
    <div className="pt-1">
      <BalanceSplitBar nets={amount > 0 ? [amount] : []} currency="SGD" />
      <BalanceSection
        title="🤑 Collectables"
        empty="💁 No one owes you"
        loading={false}
      >
        {owed > 0
          ? [
              <div key="friend" data-at="friend">
                <BalanceRow
                  avatar={
                    <Aim>
                      <Person name="Alex Carter" />
                    </Aim>
                  }
                  label="Alex owes you"
                  onClick={none}
                >
                  <BalanceAmount
                    amount={owed}
                    currency="SGD"
                    baseCurrency="SGD"
                  />
                </BalanceRow>
              </div>,
            ]
          : []}
      </BalanceSection>
    </div>
  );
};

// * One friend ==================================================================

interface Debt {
  group: string;
  at: string;
  amount: number;
  gone?: boolean;
}

const DebtRow = ({ group, at, amount }: Debt) => {
  const shown = useCount(amount);
  return (
    <div data-at={at} className="bg-card">
      <Cell>
        <CellContent>
          <CellTitle>
            <Aim>{group}</Aim>
          </CellTitle>
        </CellContent>
        <CellAside>
          <span>
            🇸🇬 <span className="text-success">+ {sgd(shown)}</span>
          </span>
        </CellAside>
        <CellChevron />
      </Cell>
    </div>
  );
};

const FriendSheet = ({ open, debts }: { open: boolean; debts: Debt[] }) => (
  <Sheet open={open} title="Settle debts?">
    <Section>
      <SectionContent>
        <Cell>
          <CellMedia variant="avatar">
            <Person name="Alex Carter" />
          </CellMedia>
          <CellContent>
            <CellLabel className="text-muted-foreground">Alex owes</CellLabel>
            <CellTitle>You</CellTitle>
          </CellContent>
          <CellAside>
            <span className="text-success font-semibold">{sgd(51)}</span>
            <span className="text-caption text-muted-foreground">Total</span>
          </CellAside>
        </Cell>
      </SectionContent>
    </Section>
    <Section>
      <SectionHeader>Breakdown</SectionHeader>
      <SectionContent>
        {debts.map((debt, index) => (
          <Fold key={debt.at} open={!debt.gone}>
            {index > 0 && <Separator className="ml-4" />}
            <DebtRow {...debt} />
          </Fold>
        ))}
      </SectionContent>
    </Section>
    <div className="grid gap-2.5 px-4 pt-3">
      <Button data-at="settle" tabIndex={-1}>
        Settle All ✅
      </Button>
      <Button variant="secondary" tabIndex={-1}>
        Nudge 👋
      </Button>
    </div>
  </Sheet>
);

const DEBTS: Debt[] = [
  { group: "Bali trip 🌴", at: "bali", amount: 30 },
  { group: "Flat 12", at: "flat", amount: 12 },
  { group: "Supper club", at: "supper", amount: 9 },
];

const friends: Film = {
  banana: "cash",
  steps: [
    { ms: 1200, far: true },
    { ms: 1200, tap: "friend" },
    { ms: 1700, look: "flat" },
    { ms: 1200, tap: "settle", zoom: 1.06 },
    { ms: 2900, look: "done", zoom: 1 },
  ],
  Screen: ({ step }) => {
    const settled = step >= 4;
    return (
      <>
        <PeoplePage owed={settled ? 0 : 51} />
        <FriendSheet open={step === 2 || step === 3} debts={DEBTS} />
        {settled && (
          <div
            data-at="done"
            className="film-rise glass-popover rounded-card text-callout min-h-13 absolute inset-x-4 bottom-5 flex items-center justify-between pl-[18px] pr-4"
            style={{ animationDelay: "0.2s" }}
          >
            Settled all with Alex
            <X className="text-muted-foreground size-[18px]" />
          </div>
        )}
      </>
    );
  },
};

const PeoplePage = ({ owed }: { owed: number }) => (
  <Page shown title="🙂 You">
    <ViewTabs
      ref={none}
      value="groups"
      tabs={[
        { value: "groups", label: "People" },
        { value: "personal", label: "Personal" },
      ]}
      onSelect={none}
    />
    <People owed={owed} />
  </Page>
);

const GroupRow = ({
  at,
  name,
  members,
}: {
  at: string;
  name: string;
  members: number;
}) => (
  <Cell data-at={at}>
    <CellMedia variant="avatar">
      <Person name={name} />
    </CellMedia>
    <CellContent>
      <CellTitle className="font-semibold">
        <Aim>{name}</Aim>
      </CellTitle>
      <CellCaption>{members} members</CellCaption>
    </CellContent>
    <CellChevron />
  </Cell>
);

const moveDebt: Film = {
  banana: "flexing",
  steps: [
    { ms: 1300, far: true },
    { ms: 1200, tap: "bali" },
    { ms: 1500, tap: "to-flat" },
    { ms: 1500, tap: "move" },
    {
      ms: 1100,
      look: "flat",
      fly: {
        from: "bali",
        to: "flat",
        what: (
          <span className="bg-success text-body rounded-full px-3.5 py-1.5 font-semibold text-white">
            {sgd(30)}
          </span>
        ),
      },
    },
    { ms: 2300, look: "flat" },
  ],
  Screen: ({ step }) => {
    const moved = step >= 5;
    return (
      <>
        <PeoplePage owed={51} />
        <FriendSheet
          open
          debts={DEBTS.map((debt) =>
            debt.at === "bali"
              ? { ...debt, gone: moved }
              : debt.at === "flat"
                ? { ...debt, amount: moved ? 42 : 12 }
                : debt
          )}
        />
        <Sheet open={step === 2 || step === 3} title="Move debt">
          <Section>
            <SectionHeader>Moving from</SectionHeader>
            <SectionContent>
              <Cell>
                <CellMedia variant="avatar">
                  <Person name="Alex Carter" />
                </CellMedia>
                <CellContent>
                  <CellLabel className="text-muted-foreground">
                    Alex owes you
                  </CellLabel>
                  <CellTitle className="text-success font-medium tabular-nums">
                    {sgd(30)}
                  </CellTitle>
                  <CellCaption>in Bali trip 🌴</CellCaption>
                </CellContent>
              </Cell>
            </SectionContent>
          </Section>
          <Section>
            <SectionHeader>Moving to</SectionHeader>
            <SectionContent>
              <GroupRow at="to-flat" name="Flat 12" members={3} />
              <GroupRow at="to-supper" name="Supper club" members={5} />
            </SectionContent>
          </Section>
        </Sheet>
        <div
          className="film-scrim"
          style={{ opacity: step === 3 ? "var(--scrim)" : 0 }}
        />
        <div
          className="film-dialog bg-card -ml-[150px] -mt-[90px] w-[300px] rounded-[34px] px-3.5 pb-3.5 pt-[22px]"
          style={{
            scale: step === 3 ? "1" : "0.8",
            opacity: step === 3 ? 1 : 0,
          }}
        >
          <p className="text-body mx-2 mb-1.5 font-semibold">Move this debt?</p>
          <p className="text-callout mx-2">
            {`Moves ${sgd(30)} from "Bali trip 🌴" to "Flat 12". Removes it here, adds it there.`}
          </p>
          <div className="text-body mt-5 flex gap-2 text-center font-medium">
            <span className="bg-foreground/12 h-12 flex-1 rounded-full leading-[48px]">
              Cancel
            </span>
            <span
              data-at="move"
              className="bg-primary text-primary-foreground h-12 flex-1 rounded-full leading-[48px]"
            >
              Move
            </span>
          </div>
        </div>
      </>
    );
  },
};

// * Adding an expense ===========================================================

interface AddExpenseProps {
  shown?: boolean;
  on?: Entry["on"];
  /** How far it is scrolled up. */
  scrolled: number;
  amount: string;
  what?: string;
  repeat: RecurrencePreset;
  category?: { emoji: string; title: string };
}

const ExpenseSteps = ({ current }: { current: number }) => (
  <Steps
    className="mx-6 mb-6"
    steps={["Amount", "Paid by", "Split Mode"]}
    current={current}
  />
);

/** The first step of the form. */
const AddExpense = ({
  shown = true,
  on = [1, 10],
  scrolled,
  amount,
  what,
  repeat,
  category,
}: AddExpenseProps) => (
  <Page shown={shown} title="+ Add expense">
    <div
      className="film-scroll"
      data-scrolled={scrolled}
      style={{ translate: `0 ${-scrolled}px` }}
    >
      <ExpenseSteps current={0} />
      <Section>
        <SectionHeader>Amount</SectionHeader>
        <SectionContent>
          <Cell>
            <CellMedia>
              <CurrencyFlag countryCode="SG" flagEmoji="🇸🇬" size={28} />
            </CellMedia>
            <CellContent>
              <CellTitle>Singapore Dollar</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
          <Separator className="mx-4" />
          <AmountInput value={amount} currency="SGD" onValueChange={none} />
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>
          <span>Details</span>
          <span className="tabular-nums">
            {what?.length ?? 0} / 60 characters
          </span>
        </SectionHeader>
        <SectionContent>
          <Cell>
            <span
              className={cn(
                "h-11",
                !what && "text-muted-foreground opacity-70"
              )}
            >
              {what ?? "e.g. Supper at Paradise Biryani"}
            </span>
          </Cell>
          <Cell>
            <CellMedia>
              <IconTile color="red">
                <Calendar />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Transaction Date</CellTitle>
            </CellContent>
            <CellAction>{formatExpenseDate(dateOf(on))}</CellAction>
          </Cell>
          <Cell data-at="repeat">
            <CellMedia>
              <IconTile color="green">
                <Repeat />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>
                <Aim>Repeat</Aim>
              </CellTitle>
            </CellContent>
            <CellAction>
              <span
                key={repeat}
                className={repeat === "NONE" ? undefined : "film-swap"}
              >
                {PRESET_LABEL[repeat]}
              </span>
            </CellAction>
            <CellChevron />
          </Cell>
          <Fold open={repeat !== "NONE"}>
            <Separator className="ml-[61px]" />
            <Cell>
              <CellMedia>
                <IconTile color="orange">
                  <CalendarOff />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>End Date</CellTitle>
              </CellContent>
              <CellAction>Never</CellAction>
            </Cell>
          </Fold>
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Category</SectionHeader>
        <SectionContent>
          <Cell data-at="category" tone={category ? undefined : "primary"}>
            {category ? (
              <CellMedia variant="emoji">
                <span className="film-pop" style={{ animationDelay: "0.6s" }}>
                  {category.emoji}
                </span>
              </CellMedia>
            ) : (
              <CellMedia>
                <Plus strokeWidth={1.8} />
              </CellMedia>
            )}
            <span data-at="category-emoji" className="absolute left-[29px]" />
            <CellContent>
              <CellTitle>
                <Aim>{category?.title ?? "Pick a category"}</Aim>
              </CellTitle>
            </CellContent>
            {category ? (
              <span className="bg-muted text-muted-foreground grid size-6 place-items-center rounded-full">
                <X className="size-3.5" strokeWidth={2.6} />
              </span>
            ) : (
              <CellChevron />
            )}
          </Cell>
        </SectionContent>
      </Section>
    </div>
  </Page>
);

const CATEGORIES = [
  ["🍜", "Food"],
  ["🚕", "Transport"],
  ["🏠", "Home"],
  ["🛒", "Groceries"],
  ["🎉", "Entertainment"],
  ["✈️", "Travel"],
  ["💊", "Health"],
  ["🛍️", "Shopping"],
  ["💡", "Utilities"],
  ["📦", "Other"],
] as const;

const categories: Film = {
  banana: "sparkly-eyes",
  steps: [
    { ms: 1200, far: true },
    { ms: 1300, tap: "category" },
    { ms: 1700, tap: "Groceries" },
    {
      ms: 2900,
      look: "category",
      zoom: 1.2,
      fly: {
        from: "Groceries",
        to: "category-emoji",
        what: <span className="text-[29px] leading-none">🛒</span>,
      },
    },
  ],
  Screen: ({ step }) => (
    <>
      <AddExpense
        scrolled={step === 0 ? 0 : 150}
        amount="18.40"
        repeat="NONE"
        category={step >= 3 ? { emoji: "🛒", title: "Groceries" } : undefined}
      />
      <Sheet open={step === 2} title="Pick a category">
        <TileGrid className="px-4 pb-2 pt-0">
          {CATEGORIES.map(([emoji, title], index) => (
            <Tile
              // Comes in again with each time the sheet opens.
              key={`${title} ${step === 2}`}
              data-at={title}
              className={cn("bg-card", step === 2 && "film-pop")}
              style={{ animationDelay: `${0.12 + index * 0.03}s` }}
            >
              <TileMedia>{emoji}</TileMedia>
              <TileTitle>{title}</TileTitle>
            </Tile>
          ))}
          <Tile dashed>
            <TileMedia>
              <Plus />
            </TileMedia>
            <TileTitle>Create</TileTitle>
          </Tile>
        </TileGrid>
      </Sheet>
    </>
  ),
};

const PRESETS = ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
/** Newest first, like the list. */
const RENTS: Entry[] = [12, 11, 10].map((month) => ({
  emoji: "🏠",
  what: "Rent",
  amount: 900,
  parts: 3,
  on: [1, month],
}));

const recurring: Film = {
  banana: "laughing",
  steps: [
    { ms: 1200, far: true },
    { ms: 1200, tap: "repeat" },
    { ms: 1600, tap: "monthly" },
    { ms: 1700, look: "repeat", zoom: 1.2 },
    { ms: 1000, look: "months", zoom: 1.08 },
    { ms: 1000, look: "months", zoom: 1.08 },
    { ms: 2600, look: "months", zoom: 1.08 },
  ],
  Screen: ({ step }) => (
    <>
      <AddExpense
        scrolled={step === 0 ? 0 : 150}
        amount="900"
        what="Rent"
        repeat={step >= 3 ? "MONTHLY" : "NONE"}
        category={{ emoji: "🏠", title: "Home" }}
      />
      <Sheet open={step === 2} title="Repeat">
        <Section>
          <SectionContent>
            {PRESETS.map((preset) => (
              <Cell key={preset} data-at={preset.toLowerCase()}>
                <CellContent>
                  <CellTitle>
                    <Aim>{PRESET_LABEL[preset]}</Aim>
                  </CellTitle>
                </CellContent>
                {preset === "NONE" && (
                  <Check
                    className="text-primary size-[22px]"
                    strokeWidth={2.4}
                  />
                )}
                {preset === "WEEKLY" && <CellChevron />}
              </Cell>
            ))}
            <Cell tone="primary">
              <CellContent>
                <CellTitle>{PRESET_LABEL.CUSTOM}…</CellTitle>
              </CellContent>
              <CellChevron />
            </Cell>
          </SectionContent>
        </Section>
      </Sheet>
      <Page shown={step >= 4} title="👥 Group">
        <GroupTabs />
        <div data-at="months" className="h-[380px]">
          {RENTS.map((entry, index) => {
            const logged = step >= 4 + (RENTS.length - 1 - index);
            return (
              <Fold key={entry.on[1]} open={logged}>
                <div className={logged ? "film-pop" : undefined}>
                  <SectionHeader variant="title" className="mx-4 pt-1">
                    {monthOf(entry)}
                  </SectionHeader>
                  <Section>
                    <SectionContent>
                      <EntryRow entry={entry} recurring />
                    </SectionContent>
                  </Section>
                </div>
              </Fold>
            );
          })}
        </div>
      </Page>
    </>
  ),
};

const GroupTabs = () => (
  <ViewTabs
    ref={none}
    value="transaction"
    tabs={[
      { value: "balance", label: "Balances" },
      { value: "transaction", label: "Transactions" },
    ]}
    onSelect={none}
  />
);

// * Snapshots ===================================================================

const TRIP: Entry[] = [
  { emoji: "✈️", what: "Villa", amount: 900, on: [9, 8], parts: 3 },
  {
    emoji: "🍜",
    what: "Seafood dinner",
    amount: 540,
    on: [8, 8],
    parts: 3,
    payer: "Alex",
  },
  { emoji: "🚕", what: "Scooters", amount: 180, on: [8, 8], parts: 3 },
  {
    emoji: "🎉",
    what: "Surf lesson",
    amount: 300,
    on: [7, 8],
    parts: 3,
    payer: "Sam",
  },
];
const TRIP_BARS = [
  { key: "travel", label: "✈️ Travel", value: 300 },
  { key: "food", label: "🍜 Food", value: 180 },
  { key: "fun", label: "🎉 Entertainment", value: 100 },
  { key: "transport", label: "🚕 Transport", value: 60 },
];
const TRIP_DATES = "7 Aug 2026 – 9 Aug 2026";

const Charts = () => {
  // Starts at nothing, so that it counts up as the bars grow.
  const [total, setTotal] = useState(0);
  useEffect(() => setTotal(640), []);
  const shown = useCount(total);
  return (
    <>
      <PageHeader>
        <PageHeaderTitle size="sm">Bali trip</PageHeaderTitle>
        <PageHeaderDescription className="text-callout mt-0">
          {TRIP_DATES}
        </PageHeaderDescription>
        <PageHeaderAmount className="text-destructive">
          {sgd(shown)}
        </PageHeaderAmount>
        <PageHeaderDescription className="text-callout mt-0">
          4 expenses
        </PageHeaderDescription>
      </PageHeader>
      <div className="px-4 pb-4">
        <Tabs value="cat">
          <TabsList>
            <TabsTrigger value="cat" className="flex-1">
              📋 Category
            </TabsTrigger>
            <TabsTrigger value="date" className="flex-1">
              📅 Date
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <Section data-at="chart">
        <SectionHeader>By category · your share</SectionHeader>
        <SectionContent>
          <BarChart
            aria-label="Your share by category"
            data={TRIP_BARS}
            formatValue={sgd}
          />
        </SectionContent>
      </Section>
    </>
  );
};

const spending: Film = {
  banana: "questioning",
  steps: [
    { ms: 1100, far: true },
    { ms: 1100, tap: "snapshots" },
    { ms: 1300, tap: "add-snapshot" },
    { ms: 1300, tap: "all" },
    { ms: 1400, tap: "create", zoom: 1 },
    { ms: 1300, tap: "trip" },
    { ms: 1400, tap: "charts" },
    { ms: 1200, far: true },
    { ms: 2400, look: "chart", zoom: 1.1 },
  ],
  Screen: ({ step }) => {
    const picked = step >= 4;
    const charted = step >= 7;
    return (
      <>
        <Page shown title="👥 Group">
          <Section>
            <SectionContent>
              <ProfileRow
                name="Bali trip"
                description="3 members"
                onClick={none}
              />
              <Cell data-at="snapshots">
                <CellMedia>
                  <IconTile color="red">
                    <Aperture />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>
                    <Aim>Snapshots</Aim>
                  </CellTitle>
                  <CellCaption>See what you have spent</CellCaption>
                </CellContent>
                <CellAction>0</CellAction>
                <CellChevron />
              </Cell>
              <Cell>
                <CellMedia>
                  <IconTile color="blue">
                    <WandSparkles />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>Simplify debts</CellTitle>
                  <CellCaption>Combine debts to simplify payments</CellCaption>
                </CellContent>
                <CellAction>
                  <Switch checked tabIndex={-1} />
                </CellAction>
              </Cell>
            </SectionContent>
          </Section>
          <GroupTabs />
          <Section>
            <SectionContent>
              {TRIP.slice(0, 3).map((entry, index) => (
                <EntryRow
                  key={entry.what}
                  entry={entry}
                  separator={index > 0}
                  sameDay={index === 2}
                />
              ))}
            </SectionContent>
          </Section>
        </Page>
        <Page shown={step >= 2} title="📸 Snapshots">
          {step < 5 ? (
            <EmptySection
              media="📸"
              description="Create snapshots of your expenses to see how much you spent"
            >
              <Button data-at="add-snapshot" tabIndex={-1}>
                <Plus className="size-5" />
                Add snapshot
              </Button>
            </EmptySection>
          ) : (
            <Section>
              <SectionContent>
                <Cell tone="primary">
                  <CellMedia>
                    <Plus />
                  </CellMedia>
                  <CellContent>
                    <CellTitle>Add snapshot</CellTitle>
                  </CellContent>
                </Cell>
                <TripCell at="trip" />
              </SectionContent>
            </Section>
          )}
        </Page>
        <Page shown={step === 3 || step === 4} title="📸 Create snapshot">
          <Section>
            <SectionHeader>Give your snapshot a title</SectionHeader>
            <SectionContent>
              <Cell>Bali trip</Cell>
            </SectionContent>
          </Section>
          <Section>
            <SectionHeader>
              Include expenses
              {picked && <span>{TRIP.length} selected</span>}
            </SectionHeader>
            <SectionContent>
              <Cell tone="primary" data-at="all">
                <CellMedia>
                  <Aim>
                    <Checkbox checked={picked} tabIndex={-1} />
                  </Aim>
                </CellMedia>
                <CellContent>
                  <CellTitle>Select all expenses</CellTitle>
                </CellContent>
              </Cell>
              <Cell tone="primary">
                <CellMedia>
                  <CalendarArrowUp strokeWidth={1.8} />
                </CellMedia>
                <CellContent>
                  <CellTitle>Jump to date</CellTitle>
                </CellContent>
              </Cell>
              {TRIP.map((entry, index) => (
                <Cell
                  key={entry.what}
                  selected={picked}
                  className="py-3 transition-colors duration-300"
                >
                  <CellControl>
                    <span
                      key={String(picked)}
                      className={picked ? "film-pop flex" : "flex"}
                      style={{ animationDelay: `${index * 0.07}s` }}
                    >
                      <Checkbox checked={picked} tabIndex={-1} />
                    </span>
                  </CellControl>
                  <CellMedia variant="avatar">
                    <EmojiTile>{entry.emoji}</EmojiTile>
                  </CellMedia>
                  <CellContent className="gap-0.5">
                    <CellTitle className="font-medium">{entry.what}</CellTitle>
                    <RowDetails
                      details={[formatExpenseDateCompact(dateOf(entry.on))]}
                    >
                      {entry.payer ?? "You"}
                    </RowDetails>
                  </CellContent>
                  <RelationAside expense={expenseOf(entry)} userId={ME} />
                </Cell>
              ))}
            </SectionContent>
          </Section>
          <TelegramButton at="create" save>
            Create snapshot
          </TelegramButton>
        </Page>
        <Sheet open={step === 6} title="Snapshot">
          <Section className="mb-3">
            <SectionContent>
              <TripCell />
            </SectionContent>
          </Section>
          <ActionBar>
            <ActionBarItem data-at="charts" tabIndex={-1}>
              <BarChart3 />
              Charts
            </ActionBarItem>
            <ActionBarItem tabIndex={-1}>
              <Send />
              Share
            </ActionBarItem>
            <ActionBarItem tabIndex={-1}>
              <Pencil />
              Edit
            </ActionBarItem>
          </ActionBar>
          <Section>
            <SectionHeader>Your expenses</SectionHeader>
            <SectionContent>
              {TRIP.slice(0, 2).map((entry) => (
                <SnapshotExpenseCell
                  key={entry.what}
                  emoji={entry.emoji}
                  description={entry.what}
                  payerName={entry.payer ?? "You"}
                  amount={entry.amount}
                  share={entry.amount / (entry.parts ?? 1)}
                  currency="SGD"
                  date={dateOf(entry.on)}
                />
              ))}
            </SectionContent>
          </Section>
        </Sheet>
        <Page shown={charted} title="📸 Snapshot">
          {charted && <Charts />}
        </Page>
      </>
    );
  },
};

const TripCell = ({ at }: { at?: string }) => (
  <Cell data-at={at}>
    <CellContent>
      <CellTitle className="font-semibold">
        <Aim>Bali trip</Aim>
      </CellTitle>
      <CellCaption>{TRIP_DATES}</CellCaption>
    </CellContent>
    <CellAside>
      <span className="text-destructive">{sgd(640)}</span>
      <CellCaption>4 expenses</CellCaption>
    </CellAside>
  </Cell>
);

// * Claude ======================================================================

/** The only film that leaves Banana, as it is their own Claude that connects. */
const claude: Film = {
  banana: "loving-it",
  steps: [
    { ms: 1200, far: true },
    { ms: 1300, tap: "connect" },
    { ms: 1900, tap: "add-to-claude" },
    { ms: 1900, tap: "add" },
    { ms: 2200, tap: "allow", zoom: 1 },
    { ms: 2000, look: "app" },
    { ms: 1300, look: "chat", zoom: 1.05 },
    { ms: 2700, look: "chat", zoom: 1.05 },
  ],
  Screen: ({ step }) => {
    const connected = step >= 5;
    return (
      <>
        <Page shown title="🍌 Banana Splitz">
          <div className="mx-4 px-4 pb-4 pt-2">
            <p className="text-heading font-bold">Bring your own AI</p>
            <p className="text-callout text-muted-foreground mt-1">
              Just tell it what you spent.
            </p>
          </div>
          <Section>
            <SectionContent data-at="app">
              <Cell>
                <CellMedia variant="avatar">
                  <AppLogo app="Claude" />
                </CellMedia>
                <CellContent>
                  <CellTitle className="font-semibold">Claude</CellTitle>
                  <CellCaption className="flex items-center gap-1.5">
                    {connected && (
                      <span className="film-pop bg-success size-2 flex-none rounded-full" />
                    )}
                    {connected ? "Just now" : "Not connected"}
                  </CellCaption>
                </CellContent>
                <CellAction>
                  {connected ? (
                    <Button
                      size="sm"
                      variant="glass"
                      tabIndex={-1}
                      className="film-pop"
                    >
                      Disconnect
                    </Button>
                  ) : (
                    <Button size="sm" data-at="connect" tabIndex={-1}>
                      Connect
                    </Button>
                  )}
                </CellAction>
              </Cell>
            </SectionContent>
          </Section>
        </Page>
        <Sheet open={step === 2} title="Connect Claude">
          <div className="flex flex-col items-center px-8 pb-6 pt-4 text-center">
            <BananaToApp app="Claude" />
            <p className="text-body mt-5 text-balance">{CLAUDE_PITCH}</p>
          </div>
          <div className="grid gap-2 px-4">
            <Button data-at="add-to-claude" tabIndex={-1}>
              Add to Claude
            </Button>
            <Button variant="ghost" tabIndex={-1}>
              Copy link instead
            </Button>
          </div>
        </Sheet>
        {/* Claude's own dialog, with only what matters here. */}
        <Page shown={step === 3 || step === 4} title="Your Claude">
          <div className="bg-card rounded-card mx-4 mt-2 grid gap-3 p-5">
            <div className="flex items-center gap-3">
              <AppLogo app="Claude" className="size-9" />
              <p className="text-body font-semibold">Add custom connector</p>
            </div>
            <p className="bg-muted text-body rounded-[12px] px-4 py-3">
              Banana Splitz
            </p>
            <p className="bg-muted text-body text-muted-foreground truncate rounded-[12px] px-4 py-3">
              Banana&apos;s link, filled in
            </p>
            <div className="flex justify-end gap-2 pt-1">
              <Button size="sm" variant="ghost" tabIndex={-1}>
                Cancel
              </Button>
              <Button size="sm" data-at="add" tabIndex={-1}>
                Add
              </Button>
            </div>
          </div>
        </Page>
        <Page shown={step === 4} title="🍌 Banana Splitz">
          <div className="bg-card rounded-card mx-4 px-5 pb-5 pt-6 text-center">
            <p className="text-heading/tight text-balance font-bold">
              Connect Claude to Banana Splitz?
            </p>
            <p className="text-body text-muted-foreground mt-2">
              It will act as you, in all your groups.
            </p>
            <ul className="text-callout my-5 grid list-disc gap-2 pl-5 text-left">
              <li>See your groups, expenses and balances</li>
              <li>
                Add and delete expenses and payments, and change group settings
              </li>
            </ul>
            <div className="grid">
              <Button data-at="allow" tabIndex={-1}>
                Log in with Telegram
              </Button>
            </div>
          </div>
        </Page>
        <Page shown={step >= 6} title="Your Claude">
          <div
            data-at="chat"
            className="grid h-[340px] content-start gap-5 px-5 pt-6"
          >
            {step >= 6 && (
              <p
                style={{ animationDelay: "0.4s" }}
                className="film-pop bg-card text-body max-w-[260px] justify-self-end rounded-[22px] px-4 py-3"
              >
                $24 for supper, split with Alex
              </p>
            )}
            {step >= 7 && (
              <div className="film-pop flex items-start gap-3">
                <AppLogo app="Claude" className="size-9" />
                <p className="text-body max-w-[260px] pt-1.5">
                  Added to Banana. Alex owes you $12.
                </p>
              </div>
            )}
          </div>
        </Page>
      </>
    );
  },
};

export const FILMS: Record<NewFeature, Film> = {
  "my-page": personal,
  categories,
  recurring,
  spending,
  friends,
  "move-debt": moveDebt,
  claude,
};
