import { type ReactNode, useEffect, useMemo, useState } from "react";
import {
  ArrowDownIcon,
  ArrowDownUpIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowRightLeftIcon,
  ArrowUpIcon,
  CalendarArrowUpIcon,
  CalendarIcon,
  ClockIcon,
  DollarSignIcon,
  LinkIcon,
  PencilIcon,
  RepeatIcon,
} from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/accordion";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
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
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import { Switch } from "@repo/ui/components/switch";
import { cn } from "@repo/ui/lib/utils";
import {
  categoryOf,
  Confirm,
  Face,
  firstName,
  Money,
  Nothing,
  PayNow,
  PersonRow,
  Sticker,
  tap,
  toneClass,
  Total,
} from "./chat-parts";
import {
  type Balance,
  BASE,
  type ChatId,
  chatName,
  counterparties,
  currencyName,
  dayFull,
  dayJump,
  type Filters,
  flag,
  groupBalances,
  monthLong,
  moveDebt,
  moveTargets,
  orBase,
  rate,
  removeTx,
  setFilters,
  settle,
  settleEverywhere,
  toBase,
  type Tx,
  update,
  useChat,
  visibleMonths,
  weekday,
} from "./chat-store";
import { fmt, person } from "./data";
import { type Params, useNav } from "./shell";

interface DrawerProps {
  params: Params;
  close: () => void;
}

const DRAWER_CLOSE_MS = 480;
/** Changes the ledger once the drawer is gone, so it does not empty on the way out. */
const closeThen = (close: () => void, change: () => void) => {
  close();
  setTimeout(change, DRAWER_CLOSE_MS);
};
const text = (value: unknown, fallback: string) =>
  typeof value === "string" ? value : fallback;

/** Keeps the last value, and closes the drawer once there is nothing left. */
const useLastValue = <T,>(value: T | undefined, close: () => void) => {
  const [last, setLast] = useState(value);
  if (value !== undefined && value !== last) setLast(value);
  const emptied = value === undefined && last !== undefined;
  useEffect(() => {
    if (emptied) close();
    // `close` changes on every render of the shell.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emptied]);
  return last;
};

const CopyPhone = () => {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      disabled={copied}
      onClick={() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 900);
      }}
    >
      {copied ? "✅ Copied" : "Copy Phone No. 📲"}
    </Button>
  );
};

const AllSettled = () => (
  <DrawerBody>
    <Section>
      <SectionContent>
        <Nothing>🔥 You are all settled</Nothing>
      </SectionContent>
    </Section>
  </DrawerBody>
);

const useDebt = (
  params: Params,
  sign: 1 | -1,
  fallback: Balance & { person: string }
) => {
  const state = useChat();
  return useState(() => {
    const id = text(params.id, fallback.person);
    const currency = text(params.currency, BASE);
    if (typeof params.amount === "number")
      return { person: id, currency, amount: Math.abs(params.amount) * sign };
    const balances = groupBalances(state, sign).find(
      (item) => item.person === id
    )?.balances;
    const balance =
      balances?.find((item) => item.currency === currency) ?? balances?.[0];
    return { ...fallback, person: id, ...balance };
  })[0];
};

const SettleDebt = ({
  debt,
  close,
}: {
  debt: Balance & { person: string };
  close: () => void;
}) => {
  const { push, open } = useNav();
  const { show } = useSnackbar();
  const { currency } = debt;
  const owe = debt.amount < 0;
  const amount = Math.abs(debt.amount);
  const name = firstName(debt.person);
  const foreign = currency !== BASE;
  return (
    <>
      <DrawerBody>
        <div className="mx-6 mb-5 flex flex-col items-center text-center">
          <Sticker mood={owe ? "💸" : "📣"} />
          <p className="mt-1.5 font-medium">
            {owe ? `You owe ${name}` : `${name} owes you`}
          </p>
          <p
            className={cn(
              "text-hero font-semibold tabular-nums",
              toneClass(debt.amount)
            )}
          >
            {fmt(amount, currency)}
          </p>
          {foreign && (
            <>
              <p className="text-muted-foreground mb-2">
                {orBase(amount, currency)}
              </p>
              <Badge variant="muted" size="label" className="text-footnote">
                1 {BASE} ≈ {rate(currency).toFixed(2)} {currency}
              </Badge>
            </>
          )}
        </div>
        {owe && !foreign && <PayNow />}
        <Section className="mb-3">
          <SectionHeader>Other options</SectionHeader>
          <SectionContent>
            <Cell
              render={tap(() => {
                close();
                push("record-payment", {
                  id: debt.person,
                  direction: owe ? "paid" : "received",
                  amount,
                  currency,
                });
              })}
            >
              <CellMedia className="text-primary">
                <PencilIcon strokeWidth={1.8} />
              </CellMedia>
              <CellContent>
                <CellTitle>
                  {owe
                    ? "Pay a different amount"
                    : "Received a different amount"}
                </CellTitle>
              </CellContent>
              <CellChevron />
            </Cell>
            <Cell
              render={tap(() =>
                open("move-debt", {
                  id: debt.person,
                  from: "japan",
                  currency,
                  amount: debt.amount,
                  onMoved: close,
                })
              )}
            >
              <CellMedia className="text-primary">
                <ArrowRightLeftIcon strokeWidth={1.8} />
              </CellMedia>
              <CellContent>
                <CellTitle>Move to another group</CellTitle>
              </CellContent>
              <CellChevron />
            </Cell>
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={() =>
            closeThen(close, () => {
              settle(debt.person, [debt]);
              show({ title: `Settled with ${name}` });
            })
          }
        >
          Settled ✅
        </Button>
        {owe ? (
          <CopyPhone />
        ) : (
          <Button
            variant="secondary"
            onClick={() => {
              close();
              show({ title: "Reminder sent" });
            }}
          >
            Remind 💬
          </Button>
        )}
      </DrawerFooter>
    </>
  );
};

export const Pay = ({ params, close }: DrawerProps) => {
  const debt = useDebt(params, -1, {
    person: "alex",
    currency: BASE,
    amount: -6.8,
  });
  return <SettleDebt debt={debt} close={close} />;
};

export const Receive = ({ params, close }: DrawerProps) => {
  const debt = useDebt(params, 1, {
    person: "jamie",
    currency: BASE,
    amount: 20.3,
  });
  return <SettleDebt debt={debt} close={close} />;
};

export const MultiCurrency = ({ params, close }: DrawerProps) => {
  const state = useChat();
  const { open } = useNav();
  const { show } = useSnackbar();
  const id = text(params.id, "alex");
  const debtor = params.type === "debtor";
  const current = useMemo(
    () =>
      groupBalances(state, debtor ? 1 : -1).find((item) => item.person === id),
    [state, debtor, id]
  );
  const found = useLastValue(current, close);
  if (!found) return <AllSettled />;

  const { balances } = found;
  const total = balances.reduce(
    (sum, { amount, currency }) => sum + toBase(amount, currency),
    0
  );
  return (
    <>
      <DrawerBody>
        <Section>
          <SectionContent>
            <PersonRow
              media={<Face id={id} />}
              top={debtor ? `${firstName(id)} owes` : "You owe"}
              title={debtor ? "You" : person(id).name}
              aside={<Total>{fmt(total)}</Total>}
            />
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Breakdown</SectionHeader>
          <SectionContent>
            {balances.map((balance) => (
              <PersonRow
                key={balance.currency}
                media={
                  <EmojiTile className="bg-transparent text-[30px]">
                    {flag(balance.currency)}
                  </EmojiTile>
                }
                top={currencyName(balance.currency)}
                title={<Money balance={balance} />}
                aside={<CellChevron />}
                onClick={() =>
                  open(debtor ? "receive" : "pay", { id, ...balance })
                }
              />
            ))}
          </SectionContent>
        </Section>
        {!debtor && <PayNow />}
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={() =>
            closeThen(close, () => {
              settle(id, balances);
              show({ title: `Settled all with ${firstName(id)}` });
            })
          }
        >
          Settle All ✅
        </Button>
        {!debtor && <CopyPhone />}
      </DrawerFooter>
    </>
  );
};

const DAY_MS = 86_400_000;
const countdown = (ms: number) =>
  [ms / 3_600_000, (ms / 60_000) % 60, (ms / 1000) % 60]
    .map((part) => String(Math.floor(part)).padStart(2, "0"))
    .join(":");
const duration = (ms: number) => {
  const minutes = Math.ceil(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return [hours && `${hours}h`, minutes % 60 && `${minutes % 60}m`]
    .filter(Boolean)
    .join(" ");
};

const NudgeButton = ({ id }: { id: string }) => {
  const until = useChat().nudged[id] ?? 0;
  const { show } = useSnackbar();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [until]);
  const left = until - now;

  const nudge = () => {
    if (left > 0) {
      show({ title: `Already nudged · try again in ${duration(left)}` });
      return;
    }
    const sentAt = Date.now();
    setNow(sentAt);
    update(({ nudged }) => ({ nudged: { ...nudged, [id]: sentAt + DAY_MS } }));
    show({ title: "Reminder sent 👋" });
  };
  return (
    <Button
      variant="secondary"
      className={cn(left > 0 && "text-muted-foreground tabular-nums")}
      onClick={nudge}
    >
      {left > 0 ? `⏳ ${countdown(left)}` : "Nudge 👋"}
    </Button>
  );
};

export const Counterparty = ({ params, close }: DrawerProps) => {
  const state = useChat();
  const { open } = useNav();
  const { show } = useSnackbar();
  const id = text(params.id, "sam");
  const current = useMemo(
    () =>
      counterparties(state).find(
        ({ person, buckets }) => person === id && buckets.length > 0
      ),
    [state, id]
  );
  const found = useLastValue(current, close);
  if (!found) return <AllSettled />;

  const { buckets, total } = found;
  const owe = total < 0;
  return (
    <>
      <DrawerBody>
        <Section>
          <SectionContent>
            <PersonRow
              media={<Face id={id} />}
              top={owe ? "You owe" : `${firstName(id)} owes`}
              title={owe ? person(id).name : "You"}
              aside={<Total className={toneClass(total)}>{fmt(total)}</Total>}
            />
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Breakdown</SectionHeader>
          <SectionContent>
            {buckets.map(({ chat, currency, amount }) => (
              <Cell
                key={`${chat}-${currency}`}
                render={tap(() =>
                  open("move-debt", { id, from: chat, currency, amount })
                )}
              >
                <CellContent>
                  <CellTitle>{chatName(chat)}</CellTitle>
                </CellContent>
                <CellAside>
                  <span>
                    {flag(currency)}{" "}
                    <span className={toneClass(amount)}>
                      {amount < 0 ? "−" : "+"} {fmt(amount, currency)}
                    </span>
                  </span>
                  {currency !== BASE && (
                    <span className="text-caption text-muted-foreground">
                      {orBase(amount, currency)}
                    </span>
                  )}
                </CellAside>
                <CellChevron />
              </Cell>
            ))}
          </SectionContent>
        </Section>
        {owe && <PayNow />}
      </DrawerBody>
      <DrawerFooter>
        <Button
          onClick={() =>
            closeThen(close, () => {
              settleEverywhere(id);
              show({ title: `Settled all with ${firstName(id)}` });
            })
          }
        >
          Settle All ✅
        </Button>
        {owe ? <CopyPhone /> : <NudgeButton id={id} />}
      </DrawerFooter>
    </>
  );
};

export const MoveDebt = ({ params, close }: DrawerProps) => {
  const { show } = useSnackbar();
  const id = text(params.id, "alex");
  const from = text(params.from, "japan");
  const currency = text(params.currency, BASE);
  const amount = typeof params.amount === "number" ? params.amount : -6.8;
  const { onMoved } = params;
  const [to, setTo] = useState("");
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const targets = moveTargets(id, from);
  const label = fmt(amount, currency);

  const move = () => {
    setBusy(true);
    setTimeout(() => {
      closeThen(close, () => {
        moveDebt({ person: id, from, to, currency, amount });
        show({ title: `Moved ${label} to ${chatName(to)}` });
      });
      if (typeof onMoved === "function") onMoved();
    }, 700);
  };

  return (
    <DrawerBody>
      <Section>
        <SectionHeader>Moving from</SectionHeader>
        <SectionContent>
          <PersonRow
            media={<Face id={id} />}
            top={
              amount < 0
                ? `You owe ${firstName(id)}`
                : `${firstName(id)} owes you`
            }
            title={
              <span className={cn("font-medium", toneClass(amount))}>
                {label}
              </span>
            }
            description={`in ${chatName(from)}`}
          />
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Moving to</SectionHeader>
        <SectionContent>
          {targets.length === 0 && (
            <Nothing>
              No shared groups with {firstName(id)} to move this to.
            </Nothing>
          )}
          {targets.map((group) => (
            <Cell
              key={group.id}
              render={
                <button
                  type="button"
                  aria-disabled={busy}
                  onClick={() => {
                    if (busy) return;
                    setTo(group.id);
                    setAsking(true);
                  }}
                />
              }
            >
              <CellMedia variant="avatar">
                <Avatar>
                  <AvatarFallback seed={group.id}>
                    {group.name[0]}
                  </AvatarFallback>
                </Avatar>
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">{group.name}</CellTitle>
                <CellCaption>{group.members} members</CellCaption>
              </CellContent>
              {busy && to === group.id ? (
                <CellAction>
                  <Spinner className="size-5" />
                </CellAction>
              ) : (
                <CellChevron />
              )}
            </Cell>
          ))}
        </SectionContent>
      </Section>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title="Move this debt?"
        text={`Moves ${label} from “${chatName(from)}” to “${chatName(to)}”. Removes it here, adds it there.`}
        action="Move"
        onConfirm={move}
      />
    </DrawerBody>
  );
};

/** The transaction as it was when the drawer opened. */
const useTransaction = <Type extends Tx["type"]>(
  params: Params,
  type: Type,
  fallback: string
) => {
  const { ledger } = useChat();
  return useState(() => {
    const matches = ledger.filter(
      (tx): tx is Extract<Tx, { type: Type }> => tx.type === type
    );
    return (
      matches.find(({ id }) => id === params.id) ??
      matches.find(({ id }) => id === fallback) ??
      matches[0]
    );
  })[0];
};

const DeleteButton = ({
  id,
  title,
  text: description = "You can't undo this action.",
  done,
  close,
}: {
  id: string;
  title: string;
  text?: string;
  done: string;
  close: () => void;
}) => {
  const [asking, setAsking] = useState(false);
  const { show } = useSnackbar();
  return (
    <>
      <Button variant="destructive-secondary" onClick={() => setAsking(true)}>
        Delete
      </Button>
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title={title}
        text={description}
        action="Delete"
        destructive
        onConfirm={() =>
          closeThen(close, () => {
            removeTx(id);
            show({ title: done });
          })
        }
      />
    </>
  );
};

const StatusPill = ({
  variant = "muted",
  children,
}: {
  variant?: "muted" | "destructive" | "success";
  children: ReactNode;
}) => (
  <div className="mx-4 mb-[18px] flex justify-center">
    <Badge variant={variant} size="lg">
      {children}
    </Badge>
  </div>
);

const TextSection = ({
  title,
  children,
}: {
  title: string;
  children: string;
}) => (
  <Section>
    <SectionHeader>{title}</SectionHeader>
    <SectionContent>
      <Cell>
        <CellContent>
          <CellTitle wrap>{children}</CellTitle>
        </CellContent>
      </Cell>
    </SectionContent>
  </Section>
);

const InfoCell = ({
  icon,
  title,
  value,
  muted,
}: {
  icon?: ReactNode;
  title: string;
  value: string;
  muted?: boolean;
}) => (
  <Cell>
    {icon !== undefined && (
      <CellMedia className="text-primary">{icon}</CellMedia>
    )}
    <CellContent>
      <CellTitle className={cn(muted && "text-muted-foreground")}>
        {title}
      </CellTitle>
    </CellContent>
    <CellAction>{value}</CellAction>
  </Cell>
);

const PersonAmount = ({
  id,
  amount,
  className,
}: {
  id: string;
  amount: string;
  className?: string;
}) => (
  <Cell>
    <CellMedia>
      <Face id={id} size={30} />
    </CellMedia>
    <CellContent>
      <CellTitle className={cn(id === "me" && "text-primary font-semibold")}>
        {person(id).name}
      </CellTitle>
    </CellContent>
    <CellAside>
      <span className={cn("font-semibold", className)}>{amount}</span>
    </CellAside>
  </Cell>
);

const NotFound = ({ children }: { children: string }) => (
  <DrawerBody>
    <Nothing>{children}</Nothing>
  </DrawerBody>
);

export const ExpenseDetails = ({ params, close }: DrawerProps) => {
  const { push } = useNav();
  const expense = useTransaction(params, "expense", "e1");
  if (!expense) return <NotFound>Expense not found</NotFound>;

  const { payer, shares, currency, date } = expense;
  const mine = shares.me;
  const lent = Object.entries(shares).reduce(
    (sum, [who, share]) => (who === "me" ? sum : sum + share),
    0
  );
  const { emoji, title: categoryTitle } = categoryOf(expense.cat);
  return (
    <>
      <DrawerBody>
        {payer === "me" ? (
          lent < 0.01 ? (
            <StatusPill>✅ Even</StatusPill>
          ) : (
            <StatusPill variant="success">
              💸 You&apos;re owed {fmt(lent, currency)}
            </StatusPill>
          )
        ) : mine === undefined ? (
          <StatusPill>🤷‍♂️ Not involved</StatusPill>
        ) : (
          <StatusPill variant="destructive">
            🚨 You owe {fmt(mine, currency)}
          </StatusPill>
        )}
        <Section>
          <SectionHeader>What was this for?</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <EmojiTile>{emoji}</EmojiTile>
              </CellMedia>
              <CellContent>
                <CellTitle wrap>{expense.title}</CellTitle>
                <CellCaption>{categoryTitle}</CellCaption>
              </CellContent>
            </Cell>
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Who paid for this?</SectionHeader>
          <SectionContent>
            <PersonRow
              media={<Face id={payer} />}
              top={dayFull(date)}
              title={
                <span className={cn(payer === "me" && "text-primary")}>
                  {person(payer).name} spent
                </span>
              }
              aside={<Total>{fmt(expense.amount, currency)}</Total>}
            />
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Split amounts</SectionHeader>
          <SectionContent>
            {Object.entries(shares)
              .sort(([a], [b]) => Number(b === "me") - Number(a === "me"))
              .map(([who, share]) => (
                <PersonAmount
                  key={who}
                  id={who}
                  amount={fmt(share, currency)}
                  className={cn(who === "me" && "text-destructive")}
                />
              ))}
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>How was this expense split?</SectionHeader>
          <SectionContent>
            <InfoCell title="Split Method" value={expense.split} />
          </SectionContent>
        </Section>
        {expense.recurring && (
          <Section>
            <SectionHeader>Schedule</SectionHeader>
            <SectionContent>
              <InfoCell
                icon={<RepeatIcon strokeWidth={1.8} />}
                title="Repeat"
                value="Weekly"
              />
              <InfoCell icon={null} title="Every" value={weekday(date)} muted />
              <InfoCell
                icon={<CalendarIcon strokeWidth={1.8} />}
                title="End Date"
                value="Never"
              />
              <Cell
                tone="primary"
                render={tap(() => {
                  close();
                  push("edit-recurring", { id: expense.id });
                })}
              >
                <CellContent>
                  <CellTitle>Manage schedule</CellTitle>
                </CellContent>
                <CellChevron />
              </Cell>
            </SectionContent>
          </Section>
        )}
      </DrawerBody>
      <DrawerFooter className="grid-cols-2">
        <DeleteButton
          id={expense.id}
          title="Delete Expense?"
          done="Expense deleted"
          close={close}
        />
        <Button
          onClick={() => {
            close();
            push("edit-expense", { id: expense.id });
          }}
        >
          Edit
        </Button>
      </DrawerFooter>
    </>
  );
};

export const SettlementDetails = ({ params, close }: DrawerProps) => {
  const payment = useTransaction(params, "settlement", "s2");
  if (!payment) return <NotFound>Payment not found</NotFound>;

  const { from, to, note } = payment;
  const amount = fmt(payment.amount, payment.currency);
  return (
    <>
      <DrawerBody>
        {from === "me" ? (
          <StatusPill variant="destructive">📤 You sent {amount}</StatusPill>
        ) : to === "me" ? (
          <StatusPill variant="success">📥 You received {amount}</StatusPill>
        ) : (
          <StatusPill>🤷 Not involved</StatusPill>
        )}
        {note && (
          <TextSection title="What was this settlement for?">
            {note}
          </TextSection>
        )}
        <Section>
          <SectionHeader>Who paid?</SectionHeader>
          <SectionContent>
            <PersonRow
              media={<Face id={from} />}
              top={dayFull(payment.created)}
              title={
                <span className={cn(from === "me" && "text-primary")}>
                  {person(from).name} paid
                </span>
              }
              aside={<Total>{amount}</Total>}
            />
          </SectionContent>
        </Section>
        <Section className="mb-3">
          <SectionHeader>Who received?</SectionHeader>
          <SectionContent>
            <PersonAmount id={to} amount={amount} className="text-success" />
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <DeleteButton
          id={payment.id}
          title="Delete Settlement"
          done="Settlement deleted"
          close={close}
        />
      </DrawerFooter>
    </>
  );
};

export const TransferDetails = ({ params, close }: DrawerProps) => {
  const transfer = useTransaction(params, "transfer", "t1");
  if (!transfer) return <NotFound>Transfer not found</NotFound>;

  const { debtor, creditor, direction, note } = transfer;
  const [source, target] =
    direction === "out"
      ? [transfer.chat, transfer.other]
      : [transfer.other, transfer.chat];
  return (
    <>
      <DrawerBody>
        <StatusPill>
          {debtor === "me"
            ? "🫵 Your debt was moved"
            : creditor === "me"
              ? "🫰 Owed to you, moved"
              : direction === "out"
                ? "📤 Transferred out"
                : "📥 Transferred in"}
        </StatusPill>
        {note && (
          <TextSection title="What was this transfer for?">{note}</TextSection>
        )}
        <Section>
          <SectionHeader>Movement</SectionHeader>
          <SectionContent>
            <Cell>
              <CellContent>
                <CellLabel>From</CellLabel>
                <CellTitle>{chatName(source)}</CellTitle>
              </CellContent>
              <CellAction className="text-success">− debt removed</CellAction>
            </Cell>
            <Cell>
              <CellContent>
                <CellLabel>To</CellLabel>
                <CellTitle>{chatName(target)}</CellTitle>
              </CellContent>
              <CellAction className="text-destructive">+ debt added</CellAction>
            </Cell>
          </SectionContent>
        </Section>
        <Section>
          <SectionHeader>Who owes whom</SectionHeader>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <Face id={debtor} />
              </CellMedia>
              <CellContent>
                <CellTitle className="font-semibold">
                  {person(debtor).name}
                </CellTitle>
                <CellCaption className="flex items-center gap-1">
                  <ArrowRightIcon aria-label="owes" className="size-3.5" />
                  {creditor === "me" ? "you" : person(creditor).name}
                </CellCaption>
              </CellContent>
              <Total label="Amount">
                {fmt(transfer.amount, transfer.currency)}
              </Total>
            </Cell>
          </SectionContent>
        </Section>
        <Section className="mb-3">
          <SectionHeader>Details</SectionHeader>
          <SectionContent>
            <InfoCell title="Date" value={dayFull(transfer.date)} />
          </SectionContent>
        </Section>
      </DrawerBody>
      <DrawerFooter>
        <DeleteButton
          id={transfer.id}
          title="Delete transfer"
          text="This reverses the transfer in both groups. You can't undo this action."
          done="Transfer deleted"
          close={close}
        />
      </DrawerFooter>
    </>
  );
};

const FilterSwitch = ({
  color,
  icon,
  title,
  description,
  checked,
  onCheckedChange,
}: {
  color: IconTileColor;
  icon: ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <Cell render={<label />}>
    <CellMedia>
      <IconTile color={color}>{icon}</IconTile>
    </CellMedia>
    <CellContent>
      <CellTitle>{title}</CellTitle>
      <CellCaption>{description}</CellCaption>
    </CellContent>
    <CellAction>
      <Switch
        aria-label={title}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </CellAction>
  </Cell>
);

const SortSection = <Value extends string>({
  title,
  value,
  onChange,
  options,
}: {
  title: string;
  value: Value;
  onChange: (value: Value) => void;
  options: {
    value: Value;
    label: string;
    color: IconTileColor;
    icon: ReactNode;
  }[];
}) => (
  <Section>
    <SectionHeader>{title}</SectionHeader>
    <SectionContent>
      <RadioGroup
        aria-label={title}
        value={value}
        onValueChange={(next) => onChange(next as Value)}
      >
        {options.map((option) => (
          <Cell key={option.value} render={<label />}>
            <CellMedia>
              <IconTile color={option.color}>{option.icon}</IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>{option.label}</CellTitle>
            </CellContent>
            <CellAction>
              <RadioGroupItem value={option.value} aria-label={option.label} />
            </CellAction>
          </Cell>
        ))}
      </RadioGroup>
    </SectionContent>
  </Section>
);

export const TransactionFilters = ({ params, close }: DrawerProps) => {
  const chat: ChatId = params.chat === "me" ? "me" : "japan";
  const state = useChat();
  const filters = state.filters[chat];
  const [view, setView] = useState<"filters" | "date" | "sort">("filters");
  const months = visibleMonths(state, chat);
  const change = (patch: Partial<Filters>) => setFilters(chat, patch);

  if (view === "filters")
    return (
      <DrawerBody className="min-h-[330px]">
        <Section>
          <SectionContent>
            <Cell tone="primary" render={tap(() => setView("date"))}>
              <CellMedia>
                <CalendarArrowUpIcon strokeWidth={1.8} />
              </CellMedia>
              <CellContent>
                <CellTitle>Jump to date</CellTitle>
              </CellContent>
            </Cell>
            <FilterSwitch
              color="green"
              icon={<DollarSignIcon />}
              title="Include Payments"
              description="Include payments in the transaction list"
              checked={filters.payments}
              onCheckedChange={(payments) => change({ payments })}
            />
            <FilterSwitch
              color="blue"
              icon={<LinkIcon />}
              title="Show Related Only"
              description="Show only transactions that involve you"
              checked={filters.related}
              onCheckedChange={(related) => change({ related })}
            />
            <Cell render={tap(() => setView("sort"))}>
              <CellMedia>
                <IconTile color="purple">
                  <ArrowDownUpIcon />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Sort options</CellTitle>
                <CellCaption>
                  {filters.sortBy === "date"
                    ? "Transaction date"
                    : "Created at"}{" "}
                  • {filters.order === "desc" ? "Newest first" : "Oldest first"}
                </CellCaption>
              </CellContent>
              <CellChevron />
            </Cell>
          </SectionContent>
        </Section>
      </DrawerBody>
    );

  return (
    <DrawerBody className="min-h-[330px]">
      <Button
        variant="ghost"
        size="toolbar"
        className="-mt-3 mb-1.5 ml-3 gap-1.5"
        onClick={() => setView("filters")}
      >
        <ArrowLeftIcon className="size-5" />
        Filters
      </Button>
      {view === "sort" ? (
        <>
          <SortSection
            title="Sort by"
            value={filters.sortBy}
            onChange={(sortBy) => change({ sortBy })}
            options={[
              {
                value: "date",
                label: "Transaction Date",
                color: "orange",
                icon: <CalendarIcon />,
              },
              {
                value: "created",
                label: "Created At",
                color: "purple",
                icon: <ClockIcon />,
              },
            ]}
          />
          <SortSection
            title="Order"
            value={filters.order}
            onChange={(order) => change({ order })}
            options={[
              {
                value: "desc",
                label: "Newest first",
                color: "gray",
                icon: <ArrowDownIcon />,
              },
              {
                value: "asc",
                label: "Oldest first",
                color: "gray",
                icon: <ArrowUpIcon />,
              },
            ]}
          />
        </>
      ) : (
        <Section>
          <SectionHeader>Choose via a month</SectionHeader>
          <SectionContent>
            {months.length === 0 && <Nothing>No months available</Nothing>}
            <Accordion>
              {months.map(({ key, dates }) => (
                <AccordionItem key={key} value={key}>
                  <AccordionTrigger>
                    <CellContent>
                      <CellTitle>{monthLong(key)}</CellTitle>
                    </CellContent>
                    <CellAction>
                      <Badge>{dates.length}</Badge>
                    </CellAction>
                  </AccordionTrigger>
                  <AccordionContent className="p-0">
                    {dates.map((date) => (
                      <Cell
                        key={date}
                        separator
                        tone="primary"
                        className="pl-[61px]"
                        render={tap(() =>
                          closeThen(close, () =>
                            update({ jump: { chat, date } })
                          )
                        )}
                      >
                        <CellContent>
                          <CellTitle>{dayJump(date)}</CellTitle>
                        </CellContent>
                      </Cell>
                    ))}
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </SectionContent>
        </Section>
      )}
    </DrawerBody>
  );
};
