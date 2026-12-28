import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import {
  ArrowDownIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  ChevronsUpDownIcon,
  ChevronUpIcon,
  DollarSignIcon,
  ForwardIcon,
  Link2OffIcon,
  LinkIcon,
  RepeatIcon,
  SlidersHorizontalIcon,
  XIcon,
} from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellAside,
  CellChevron,
  CellContent,
  CellCaption,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Drawer,
  DrawerBody,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Empty,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { Tile } from "@repo/ui/components/tile";
import { cn } from "@repo/ui/lib/utils";
import {
  categoryOf,
  Face,
  firstName,
  Nothing,
  RowEmoji,
  tap,
  VerticalLine,
} from "./chat-parts";
import {
  BASE,
  type ChatId,
  chatName,
  dayShort,
  type ExpenseTx,
  flag,
  type Month,
  monthLong,
  monthShort,
  setFilters,
  toBase,
  type Tx,
  update,
  useChat,
  visibleMonths,
} from "./chat-store";
import { CATEGORIES, fmt, person } from "./data";
import { useNav } from "./shell";

/** Three lines (18 + 22 + 18) and the padding of an avatar cell. */
const ROW_HEIGHT = 76;
const OVERSCAN = 3;
/** Space the sticky tabs and a month heading take above a row. */
const SCROLL_OFFSET = 100;

const DRAWERS = {
  expense: "expense-details",
  settlement: "settlement-details",
  transfer: "transfer-details",
} as const;

const Pair = ({ from, to }: { from: string; to: string }) => (
  <span className="text-muted-foreground mt-1 flex items-center gap-[5px]">
    <Face id={from} size={26} />
    <ArrowRightIcon aria-label="to" className="size-4" />
    <Face id={to} size={26} />
  </span>
);

const Highlight = ({ on, children }: { on: boolean; children: string }) => (
  <span className={cn(on && "text-primary font-medium")}>{children}</span>
);

const describe = (tx: Tx, date: string) => {
  const amount = fmt(tx.amount, tx.currency);
  const when = (
    <span className="text-footnote text-muted-foreground flex items-center gap-1 font-medium">
      {tx.type === "expense" && tx.recurring && (
        <RepeatIcon
          aria-label="Recurring"
          className="size-[13px]"
          strokeWidth={2.6}
        />
      )}
      {date}
    </span>
  );
  if (tx.type === "expense") {
    const share = tx.shares.me;
    const related = tx.payer === "me" || share !== undefined;
    return {
      media: <EmojiTile>{categoryOf(tx.cat).emoji}</EmojiTile>,
      top: (
        <Highlight on={tx.payer === "me"}>
          {`${person(tx.payer).name} spent`}
        </Highlight>
      ),
      title: `${flag(tx.currency)} ${amount}`,
      description: (
        <>
          on <span className="text-foreground font-medium">{tx.title}</span>
        </>
      ),
      aside: (
        <>
          {when}
          {related ? (
            <span className={cn(share && "text-destructive")}>
              {fmt(share ?? 0, tx.currency)}
            </span>
          ) : (
            <Link2OffIcon aria-hidden className="my-0.5 size-[17px]" />
          )}
          <span className="text-caption text-muted-foreground">
            {!related
              ? "unrelated"
              : share === undefined
                ? "No share"
                : "share"}
          </span>
        </>
      ),
    };
  }
  if (tx.type === "settlement")
    return {
      media: (
        <IconTile color="green" size="lg" shape="round">
          <DollarSignIcon />
        </IconTile>
      ),
      top: (
        <Highlight on={tx.from === "me"}>
          {`${person(tx.from).name} paid`}
        </Highlight>
      ),
      title: amount,
      description: (
        <span className={cn(tx.to === "me" && "text-primary")}>
          to{" "}
          <span
            className={cn("font-medium", tx.to !== "me" && "text-foreground")}
          >
            {tx.to === "me" ? "you" : person(tx.to).name}
          </span>
        </span>
      ),
      aside: (
        <>
          {when}
          <Pair from={tx.from} to={tx.to} />
        </>
      ),
    };
  return {
    media: (
      <IconTile
        color="blue"
        className="size-10 rounded-full [&>svg]:size-[22px]"
      >
        <ForwardIcon />
      </IconTile>
    ),
    top: `Transferred ${tx.direction === "out" ? "to" : "from"} ${chatName(tx.other)}`,
    title: amount,
    description: (
      <>
        <span className="text-foreground font-medium">
          {tx.debtor === "me" ? "Your" : `${firstName(tx.debtor)}’s`}
        </span>{" "}
        debt to{" "}
        <span className="text-foreground font-medium">
          {tx.creditor === "me" ? "you" : firstName(tx.creditor)}
        </span>
      </>
    ),
    aside: (
      <>
        {when}
        <Pair from={tx.debtor} to={tx.creditor} />
      </>
    ),
  };
};

const TransactionRow = ({
  tx,
  date,
  separator,
  flash,
}: {
  tx: Tx;
  date: string;
  separator: boolean;
  flash: boolean;
}) => {
  const { open } = useNav();
  const { media, top, title, description, aside } = describe(tx, date);
  return (
    <Cell
      separator={separator}
      render={tap(() => open(DRAWERS[tx.type], { id: tx.id }))}
      data-tx={tx.id}
      data-flash={flash || undefined}
      className={cn("h-full", flash && "bg-primary/25")}
    >
      <CellMedia variant="avatar">{media}</CellMedia>
      <CellContent>
        <CellLabel className="text-muted-foreground mb-0 truncate">
          {top}
        </CellLabel>
        <CellTitle className="tabular-nums">{title}</CellTitle>
        <CellCaption className="truncate">{description}</CellCaption>
      </CellContent>
      <CellAside className="self-start">{aside}</CellAside>
    </Cell>
  );
};

/** First and last row on screen, for rows of one height in a scrolling page. */
const useRowWindow = (ref: RefObject<HTMLElement | null>, count: number) => {
  const [range, setRange] = useState({ start: 0, end: 0 });
  const measure = useCallback(() => {
    const top = ref.current?.getBoundingClientRect().top ?? 0;
    const clamp = (row: number) => Math.min(count, Math.max(0, row));
    const start = clamp(Math.floor(-top / ROW_HEIGHT) - OVERSCAN);
    const end = clamp(Math.ceil((innerHeight - top) / ROW_HEIGHT) + OVERSCAN);
    setRange((current) =>
      current.start === start && current.end === end ? current : { start, end }
    );
  }, [ref, count]);
  useLayoutEffect(measure);
  useEffect(() => {
    // Content above the list can change height, e.g. when the old tab unmounts.
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    addEventListener("scroll", measure, { passive: true });
    addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      removeEventListener("scroll", measure);
      removeEventListener("resize", measure);
    };
  }, [measure]);
  return range;
};

/**
 * Each row sits in its own positioned wrapper, as @tanstack/react-virtual does
 * in the real app, so `Cell` cannot see its siblings.
 */
const MonthSection = ({
  month,
  sortBy,
  flashDate,
}: {
  month: Month;
  sortBy: "date" | "created";
  flashDate: string | null;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const { start, end } = useRowWindow(ref, month.items.length);
  return (
    <Section data-month={month.key}>
      <SectionHeader variant="title">{monthLong(month.key)}</SectionHeader>
      <SectionContent
        ref={ref}
        data-rows
        style={{ height: month.items.length * ROW_HEIGHT }}
      >
        {month.items.slice(start, end).map((tx, offset) => {
          const index = start + offset;
          return (
            <div
              key={tx.id}
              className="absolute inset-x-0"
              style={{
                height: ROW_HEIGHT,
                transform: `translateY(${index * ROW_HEIGHT}px)`,
              }}
            >
              <TransactionRow
                tx={tx}
                date={dayShort(tx[sortBy])}
                separator={index > 0}
                flash={flashDate !== null && tx[sortBy].startsWith(flashDate)}
              />
            </div>
          );
        })}
      </SectionContent>
    </Section>
  );
};

const FilterPill = ({
  color,
  icon,
  children,
}: {
  color: "green" | "blue" | "purple";
  icon: ReactNode;
  children: string;
}) => (
  <Badge
    variant="muted"
    size="label"
    className="h-7 gap-[5px] rounded-full py-0 pl-1 pr-[9px] max-[385px]:gap-1 max-[385px]:pr-1.5 max-[385px]:text-[12px]"
  >
    <IconTile color={color} className="size-5 rounded-full [&>svg]:size-3">
      {icon}
    </IconTile>
    {children}
  </Badge>
);

export const TransactionList = ({ chat }: { chat: ChatId }) => {
  const state = useChat();
  const { open, push } = useNav();
  const ref = useRef<HTMLDivElement>(null);
  const ignoreScrollUntil = useRef(0);
  const [monthOnScreen, setMonthOnScreen] = useState<string | null>(null);
  const [flashDate, setFlashDate] = useState<string | null>(null);

  const { jump } = state;
  const filters = state.filters[chat];
  const months = visibleMonths(state, chat);
  const inChat = state.ledger.filter((tx) => tx.chat === chat);
  const recurring = inChat.filter(
    (tx) => tx.type === "expense" && tx.recurring
  ).length;

  const scrollToRow = useCallback((monthKey: string, row = 0) => {
    const rows = ref.current?.querySelector(
      `[data-month="${monthKey}"] [data-rows]`
    );
    if (!rows) return;
    ignoreScrollUntil.current = Date.now() + 700;
    const top = scrollY + rows.getBoundingClientRect().top + row * ROW_HEIGHT;
    scrollTo({ top: top - SCROLL_OFFSET, behavior: "smooth" });
  }, []);

  useEffect(() => {
    const detectMonth = () => {
      if (Date.now() < ignoreScrollUntil.current) return;
      const sections = [
        ...(ref.current?.querySelectorAll<HTMLElement>("[data-month]") ?? []),
      ];
      const atEnd =
        scrollY > 0 &&
        scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
      const current = atEnd
        ? sections.at(-1)
        : (sections
            .filter(
              (section) =>
                section.getBoundingClientRect().top <= innerHeight * 0.55
            )
            .at(-1) ?? sections[0]);
      if (current?.dataset.month) setMonthOnScreen(current.dataset.month);
    };
    addEventListener("scroll", detectMonth, { passive: true });
    return () => removeEventListener("scroll", detectMonth);
  }, []);

  useEffect(() => {
    if (jump?.chat !== chat) return;
    const month = months.find(({ dates }) => dates.includes(jump.date));
    if (month)
      scrollToRow(
        month.key,
        month.items.findIndex((tx) => tx[filters.sortBy].startsWith(jump.date))
      );
    setFlashDate(jump.date);
    update({ jump: null });
  }, [jump, chat, months, filters.sortBy, scrollToRow]);

  useEffect(() => {
    if (!flashDate) return;
    const timer = setTimeout(() => setFlashDate(null), 1500);
    return () => clearTimeout(timer);
  }, [flashDate]);

  return (
    <div ref={ref}>
      <Section>
        <SectionContent>
          <Cell
            render={
              <button
                type="button"
                aria-label={`Filters: ${[
                  filters.payments && "payments",
                  filters.related && "related only",
                  `${filters.order === "desc" ? "newest" : "oldest"} first by ${filters.sortBy === "date" ? "date" : "creation"}`,
                ]
                  .filter(Boolean)
                  .join(", ")}`}
                onClick={() => open("filters", { chat })}
              />
            }
          >
            <CellMedia className="max-[385px]:w-10">
              <IconTile color="gray">
                <SlidersHorizontalIcon />
              </IconTile>
            </CellMedia>
            <CellContent className="-my-1 flex-row gap-[5px] max-[385px]:gap-[3px]">
              {filters.payments && (
                <FilterPill
                  color="green"
                  icon={<DollarSignIcon strokeWidth={2.6} />}
                >
                  Payments
                </FilterPill>
              )}
              {filters.related && (
                <FilterPill color="blue" icon={<LinkIcon strokeWidth={2.6} />}>
                  Related
                </FilterPill>
              )}
              <FilterPill
                color="purple"
                icon={
                  filters.order === "desc" ? (
                    <ArrowDownIcon strokeWidth={2.8} />
                  ) : (
                    <ArrowUpIcon strokeWidth={2.8} />
                  )
                }
              >
                {filters.sortBy === "date" ? "Date" : "Created"}
              </FilterPill>
            </CellContent>
            <CellAction className="max-[385px]:ml-1.5">
              <ChevronsUpDownIcon className="size-[18px]" />
            </CellAction>
          </Cell>
          {recurring > 0 && (
            <Cell render={tap(() => push("recurring", { id: chat }))}>
              <CellMedia>
                <IconTile color="purple">
                  <RepeatIcon />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Recurring expenses</CellTitle>
              </CellContent>
              <CellAction>{recurring}</CellAction>
              <CellChevron />
            </Cell>
          )}
        </SectionContent>
      </Section>
      {months.length === 0 && (
        <Empty>
          <EmptyMedia>{inChat.length ? "🔍" : "🍌"}</EmptyMedia>
          <EmptyTitle>
            {inChat.length ? "No matching transactions" : "No transactions yet"}
          </EmptyTitle>
          <EmptyDescription>
            {inChat.length
              ? "Try adjusting your filters to see more"
              : "Created expenses and settlements will appear here"}
          </EmptyDescription>
        </Empty>
      )}
      {months.map((month) => (
        <MonthSection
          key={month.key}
          month={month}
          sortBy={filters.sortBy}
          flashDate={flashDate}
        />
      ))}
      {months.length > 0 && (
        <p className="text-footnote text-muted-foreground mx-(--page-x) text-center">
          That’s all the transactions!
        </p>
      )}
      <SpendingBar
        chat={chat}
        monthOnScreen={monthOnScreen}
        onPickMonth={(month) => {
          setMonthOnScreen(month);
          scrollToRow(month);
        }}
      />
    </div>
  );
};

const CategoryStrip = ({
  ids,
  value,
  onChange,
}: {
  ids: string[];
  value: string[];
  onChange: (value: string[]) => void;
}) => {
  const strip = useRef<HTMLDivElement>(null);
  const lefts = useRef(new Map<string, number>());
  const order = [
    ...value,
    ...["none", ...ids].filter((id) => !value.includes(id)),
  ];

  // Picked categories move to the front. Slide every tile to its new place.
  useLayoutEffect(() => {
    strip.current
      ?.querySelectorAll<HTMLElement>("[data-category]")
      .forEach((tile) => {
        const id = tile.dataset.category ?? "";
        const from = lefts.current.get(id);
        if (from !== undefined && from !== tile.offsetLeft)
          tile.animate(
            [
              { transform: `translateX(${from - tile.offsetLeft}px)` },
              { transform: "none" },
            ],
            { duration: 280, easing: "cubic-bezier(.23,1,.32,1)" }
          );
        lefts.current.set(id, tile.offsetLeft);
      });
  });

  return (
    <div className="mx-(--page-x) -mt-2 mb-3 flex items-center">
      {value.length === 0 && (
        <Badge variant="muted" size="label" className="mr-1.5">
          All
        </Badge>
      )}
      <div
        ref={strip}
        role="group"
        aria-label="Filter by category"
        className="relative flex min-w-0 flex-1 gap-2 overflow-x-auto py-1.5 [scrollbar-width:none]"
      >
        {order.map((id) => {
          const on = value.includes(id);
          const { emoji, title } = categoryOf(id);
          return (
            <Tile
              key={id}
              data-category={id}
              selected={on}
              className={cn(
                "size-10 flex-none rounded-[12px] text-[21px] leading-none",
                !on && "bg-transparent"
              )}
              render={
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={title}
                  onClick={() =>
                    onChange(
                      on ? value.filter((item) => item !== id) : [...value, id]
                    )
                  }
                />
              }
            >
              {emoji}
            </Tile>
          );
        })}
      </div>
      {value.length > 0 && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Clear ${value.length} category ${value.length === 1 ? "filter" : "filters"}`}
          onClick={() => onChange([])}
        >
          <XIcon className="size-5" strokeWidth={2.4} />
        </Button>
      )}
    </div>
  );
};

const spendingByCategory = (expenses: ExpenseTx[]) => {
  const byCategory = new Map<string, Map<string, number>>();
  for (const { cat, currency, shares } of expenses) {
    const id = cat ?? "none";
    const currencies = byCategory.get(id) ?? new Map<string, number>();
    currencies.set(
      currency,
      (currencies.get(currency) ?? 0) + (shares.me ?? 0)
    );
    byCategory.set(id, currencies);
  }
  return [...byCategory]
    .map(([id, currencies]) => ({
      id,
      amounts: [...currencies].map(([currency, amount]) => ({
        currency,
        amount,
      })),
      total: [...currencies].reduce(
        (sum, [currency, amount]) => sum + toBase(amount, currency),
        0
      ),
    }))
    .sort((a, b) => b.total - a.total);
};

/** What you spent in the month on screen, split by category. */
const SpendingBar = ({
  chat,
  monthOnScreen,
  onPickMonth,
}: {
  chat: ChatId;
  monthOnScreen: string | null;
  onPickMonth: (month: string) => void;
}) => {
  const state = useChat();
  const { cats } = state.filters[chat];
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);

  const expenses = state.ledger.filter(
    (tx): tx is ExpenseTx => tx.type === "expense" && tx.chat === chat
  );
  const mine = expenses.filter(({ shares }) => shares.me !== undefined);
  const months = [...new Set(mine.map(({ date }) => date.slice(0, 7)))]
    .sort()
    .reverse();
  const wanted = picked ?? monthOnScreen;
  const month = wanted && months.includes(wanted) ? wanted : months[0];
  if (!month) return null;

  const rows = spendingByCategory(
    mine.filter(
      ({ date, cat }) =>
        date.startsWith(month) &&
        (cats.length === 0 || cats.includes(cat ?? "none"))
    )
  );
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const used = CATEGORIES.map(({ id }) => id).filter(
    (id) => cats.includes(id) || expenses.some(({ cat }) => cat === id)
  );

  return (
    <>
      <FloatingBar
        className="starting:translate-y-10 starting:opacity-0 h-12 min-h-0 py-0 transition-[translate,opacity] duration-300"
        render={
          <button
            type="button"
            aria-label="Open category damage summary"
            onClick={() => setOpen(true)}
          />
        }
      >
        <span className="text-callout font-semibold">{monthShort(month)}</span>
        <VerticalLine className="h-5 self-center" />
        <span className="text-footnote text-muted-foreground flex min-w-0 flex-1 items-center gap-[5px] font-medium">
          {cats.length === 0 && "All"}
          {cats.slice(0, 3).map((id) => (
            <span key={id} className="text-body">
              {categoryOf(id).emoji}
            </span>
          ))}
          {cats.length > 3 && `+${cats.length - 3}`}
        </span>
        <span
          className={cn(
            "font-semibold tabular-nums",
            rows.length ? "text-destructive" : "text-muted-foreground"
          )}
        >
          {fmt(total)}
        </span>
        <ChevronUpIcon className="text-muted-foreground -ml-1.5 size-[18px]" />
      </FloatingBar>
      <Drawer
        open={open}
        onOpenChange={setOpen}
        onOpenChangeComplete={(isOpen) => {
          // The page cannot scroll while a drawer is open.
          if (isOpen || !picked) return;
          onPickMonth(picked);
          setPicked(null);
        }}
      >
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>{monthShort(month)}</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <p className="text-hero text-destructive mb-5 text-center font-semibold tabular-nums">
              {fmt(total)}
            </p>
            <Section>
              <SectionContent>
                <Select
                  value={month}
                  onValueChange={(value) => value && setPicked(value)}
                  items={months.map((value) => ({
                    value,
                    label: monthShort(value),
                  }))}
                >
                  <Cell render={<SelectTrigger aria-label="Month" />}>
                    <CellContent>
                      <CellTitle>Month</CellTitle>
                    </CellContent>
                    <CellAction>
                      <SelectValue />
                    </CellAction>
                  </Cell>
                  <SelectContent>
                    {months.map((value) => (
                      <SelectItem key={value} value={value}>
                        {monthShort(value)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </SectionContent>
            </Section>
            <CategoryStrip
              ids={used}
              value={cats}
              onChange={(value) =>
                setFilters(chat, {
                  cats: value,
                  payments: value.length === 0,
                })
              }
            />
            <Section>
              <SectionContent>
                {rows.length === 0 && (
                  <Nothing>
                    No expenses in {monthShort(month)} match this filter.
                  </Nothing>
                )}
                {rows.map(({ id, amounts, total: rowTotal }) => (
                  <Cell key={id}>
                    <CellMedia>
                      <RowEmoji>{categoryOf(id).emoji}</RowEmoji>
                    </CellMedia>
                    <CellContent>
                      <CellTitle>{categoryOf(id).title}</CellTitle>
                    </CellContent>
                    <CellAside>
                      <span className="text-primary">{fmt(rowTotal)}</span>
                      {(amounts.length > 1 || amounts[0]?.currency !== BASE) &&
                        amounts.map(({ currency, amount }) => (
                          <span
                            key={currency}
                            className="text-caption text-muted-foreground"
                          >
                            {fmt(amount, currency)}
                            {currency !== BASE &&
                              ` ≈ ${fmt(toBase(amount, currency))}`}
                          </span>
                        ))}
                    </CellAside>
                  </Cell>
                ))}
              </SectionContent>
            </Section>
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
};
