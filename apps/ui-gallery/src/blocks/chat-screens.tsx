import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import {
  ApertureIcon,
  ArrowLeftRightIcon,
  ChevronsUpDownIcon,
  HandCoinsIcon,
  PlusIcon,
  WandSparklesIcon,
} from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
} from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellCaption,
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
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  PageHeader,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
} from "@repo/ui/components/page-header";
import { Quote } from "@repo/ui/components/quote";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Spinner } from "@repo/ui/components/spinner";
import { SplitBar } from "@repo/ui/components/split-bar";
import { Switch } from "@repo/ui/components/switch";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";
import { cn } from "@repo/ui/lib/utils";
import {
  Confirm,
  Face,
  firstName,
  Money,
  Nothing,
  PersonRow,
  RowEmoji,
  Sticker,
  tap,
  toneClass,
  VerticalLine,
} from "./chat-parts";
import {
  BASE,
  convertAll,
  counterparties,
  flag,
  groupBalances,
  type PersonBalance,
  update,
  useChat,
} from "./chat-store";
import { TransactionList } from "./chat-transactions";
import { CURRENCIES, GROUP, ME, person } from "./data";
import { NativeButtons, type Params, useNav } from "./shell";

const plain = (amount: number) =>
  new Intl.NumberFormat("en", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Math.abs(amount));
const withSign = (amount: number) =>
  plain(amount) === "0.00"
    ? "0.00"
    : `${amount > 0 ? "+" : "−"}${plain(amount)}`;

const BalanceSummary = ({ nets }: { nets: number[] }) => {
  const sum = (amounts: number[]) =>
    amounts.reduce((total, amount) => total + Math.abs(amount), 0);
  const owe = sum(nets.filter((net) => net < 0));
  const owed = sum(nets.filter((net) => net > 0));
  const net = Number((owed - owe).toFixed(2));
  return (
    <Section>
      <SectionContent className="flex items-center gap-4 px-4 py-3.5 tabular-nums">
        <div>
          <div className="text-caption text-muted-foreground font-semibold">
            {BASE}
          </div>
          <div className={cn("text-heading font-bold", toneClass(net))}>
            {withSign(net)}
          </div>
        </div>
        <VerticalLine />
        <div className="min-w-0 flex-1">
          <SplitBar
            aria-label={`You owe ${plain(owe)}, you are owed ${plain(owed)}`}
            segments={[
              { value: owe, tone: "destructive" },
              { value: owed, tone: "success" },
            ]}
          />
          <div className="text-footnote mt-[7px] flex justify-between font-semibold">
            <span className={toneClass(-owe)}>{withSign(-owe)}</span>
            <span className={toneClass(owed)}>{withSign(owed)}</span>
          </div>
        </div>
      </SectionContent>
    </Section>
  );
};

const ProfileRow = ({
  media,
  title,
  description,
  onClick,
}: {
  media: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
}) => (
  <Cell render={tap(onClick)}>
    <CellMedia variant="avatar-lg">{media}</CellMedia>
    <CellContent>
      <CellTitle className="font-semibold">{title}</CellTitle>
      <CellCaption>{description}</CellCaption>
    </CellContent>
    <CellChevron />
  </Cell>
);

const SnapshotsRow = ({ id }: { id: string }) => {
  const { push } = useNav();
  return (
    <Cell render={tap(() => push("snapshots", { id }))}>
      <CellMedia>
        <IconTile color="red">
          <ApertureIcon />
        </IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>Snapshots</CellTitle>
        <CellCaption>See what you have spent</CellCaption>
      </CellContent>
      <CellAction>3</CellAction>
      <CellChevron />
    </Cell>
  );
};

const BalanceSection = ({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: ReactNode[];
}) => (
  <Section>
    <SectionHeader variant="title">{title}</SectionHeader>
    <SectionContent>
      {children.length ? children : <Nothing>{empty}</Nothing>}
    </SectionContent>
  </Section>
);

const ViewTabs = ({
  screen,
  tabs,
}: {
  screen: "home" | "group";
  tabs: { value: string; label: string; content: ReactNode }[];
}) => {
  const { tab } = useChat();
  return (
    <Tabs
      value={tab[screen]}
      onValueChange={(value: string) => {
        update((state) => ({ tab: { ...state.tab, [screen]: value } }));
        scrollTo({ top: 0, behavior: "smooth" });
      }}
    >
      <TabsList
        aria-label="View"
        variant="solid"
        className="mx-(--page-x) sticky top-2 z-10 mb-5"
      >
        {tabs.map(({ value, label }) => (
          <TabsTrigger key={value} value={value} className="flex-1">
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      {tabs.map(({ value, content }) => (
        <TabsContent key={value} value={value}>
          {content}
        </TabsContent>
      ))}
    </Tabs>
  );
};

export const Home = () => {
  const state = useChat();
  const { push, open } = useNav();
  const people = counterparties(state);
  const rows = (sign: 1 | -1) =>
    people
      .filter(({ total }) => total * sign > 0)
      .map(({ person: id, total }) => (
        <PersonRow
          key={id}
          media={<Face id={id} />}
          top={
            total < 0
              ? `You owe ${person(id).name}`
              : `${person(id).name} owes you`
          }
          title={<Money balance={{ currency: BASE, amount: total }} />}
          aside={<CellChevron />}
          onClick={() => open("counterparty", { id })}
        />
      ));
  return (
    <>
      <Section className="mb-5">
        <SectionContent>
          <ProfileRow
            media={<Face id={ME.id} size={52} />}
            title={ME.name}
            description="Personal Space"
            onClick={() => push("settings", { id: "me" })}
          />
          <SnapshotsRow id="me" />
        </SectionContent>
      </Section>
      <div className="mx-(--page-x) mb-5 grid">
        <Button onClick={() => push("add-expense", { id: "me" })}>
          <PlusIcon className="size-[22px]" strokeWidth={2.4} />
          Add expense
        </Button>
      </div>
      <ViewTabs
        screen="home"
        tabs={[
          {
            value: "people",
            label: "People",
            content: (
              <>
                <BalanceSummary nets={people.map(({ total }) => total)} />
                <BalanceSection title="🚨 Debts" empty="🔥 You are all settled">
                  {rows(-1)}
                </BalanceSection>
                <BalanceSection
                  title="🤑 Collectables"
                  empty="💁 No one owes you"
                >
                  {rows(1)}
                </BalanceSection>
              </>
            ),
          },
          {
            value: "personal",
            label: "Personal",
            content: <TransactionList chat="me" />,
          },
        ]}
      />
    </>
  );
};

type ConvertStep =
  | { name: "from" }
  | { name: "to"; from: string }
  | { name: "confirm" }
  | { name: "converting"; from: string };

const ConvertCurrencies = () => {
  const { ledger } = useChat();
  const { show } = useSnackbar();
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<ConvertStep>({ name: "from" });
  // Outlives the step, so the alert keeps its text while it fades out.
  const [pair, setPair] = useState({ from: "", to: "" });
  const foreign = useMemo(
    () => [
      ...new Set(
        ledger
          .filter(({ chat, currency }) => chat === "japan" && currency !== BASE)
          .map(({ currency }) => currency)
      ),
    ],
    [ledger]
  );
  const busy = step.name === "converting";

  const convert = () => {
    setStep({ name: "converting", from: pair.from });
    setTimeout(() => {
      const changed = convertAll(pair.from, pair.to);
      setOpen(false);
      show({
        title: changed ? `Converted ${changed}` : "Nothing to convert",
      });
    }, 1100);
  };

  return (
    <>
      {foreign.length > 0 && (
        <Section>
          <SectionContent>
            <Cell
              render={tap(() => {
                setStep({ name: "from" });
                setOpen(true);
              })}
            >
              <CellMedia>
                <IconTile color="cyan">
                  <ArrowLeftRightIcon />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Convert currencies</CellTitle>
              </CellContent>
              <CellAction>
                <AvatarGroup className="-my-1">
                  {foreign.map((currency) => (
                    <EmojiTile
                      key={currency}
                      className="size-7 rounded-full text-[17px]"
                    >
                      {flag(currency)}
                    </EmojiTile>
                  ))}
                </AvatarGroup>
                <ChevronsUpDownIcon className="size-[18px]" />
              </CellAction>
            </Cell>
          </SectionContent>
        </Section>
      )}
      <Drawer open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>
              {step.name === "to" ? "Select currency" : "Convert currencies"}
            </DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            {step.name === "to" ? (
              <Section>
                <SectionContent>
                  {CURRENCIES.filter(([, code]) => code !== step.from).map(
                    ([emoji, code, name]) => (
                      <Cell
                        key={code}
                        render={tap(() => {
                          setPair({ from: step.from, to: code });
                          setStep({ name: "confirm" });
                        })}
                      >
                        <CellMedia>
                          <RowEmoji>{emoji}</RowEmoji>
                        </CellMedia>
                        <CellContent>
                          <CellTitle>{name}</CellTitle>
                        </CellContent>
                        <CellAction>{code}</CellAction>
                      </Cell>
                    )
                  )}
                </SectionContent>
                <SectionFooter>
                  Select a currency to convert all {step.from} transactions to
                </SectionFooter>
              </Section>
            ) : (
              <>
                <Quote className="mx-(--page-x) mb-5">
                  Select a foreign currency to convert, then choose which
                  currency to convert it to
                </Quote>
                <Section>
                  <SectionContent>
                    {foreign.map((currency) => {
                      const converting = busy && step.from === currency;
                      return (
                        <Cell
                          key={currency}
                          render={
                            <button
                              type="button"
                              aria-disabled={busy}
                              onClick={() =>
                                !busy && setStep({ name: "to", from: currency })
                              }
                            />
                          }
                        >
                          <CellMedia>
                            <RowEmoji>{flag(currency)}</RowEmoji>
                          </CellMedia>
                          <CellContent>
                            <CellTitle>
                              {converting
                                ? "Converting..."
                                : `Convert all ${currency}`}
                            </CellTitle>
                          </CellContent>
                          {converting ? (
                            <CellAction>
                              <Spinner className="size-5" />
                            </CellAction>
                          ) : (
                            !busy && <CellChevron />
                          )}
                        </Cell>
                      );
                    })}
                  </SectionContent>
                </Section>
              </>
            )}
            <Confirm
              open={step.name === "confirm"}
              onOpenChange={() =>
                setStep((current) =>
                  current.name === "confirm" ? { name: "from" } : current
                )
              }
              title="Convert currencies?"
              text={`Converts every ${pair.from} expense, settlement and transfer in this group to ${pair.to} at today's rate. Transfers in other groups are not affected. This cannot be undone.`}
              action="Convert"
              onConfirm={convert}
            />
          </DrawerBody>
        </DrawerContent>
      </Drawer>
    </>
  );
};

export const Group = () => {
  const state = useChat();
  const { push, open } = useNav();
  const [asking, setAsking] = useState(false);
  const { simplified } = state;
  // The alert keeps its text while it fades out after a change.
  const [disabling, setDisabling] = useState(simplified);

  const row = (
    type: "creditor" | "debtor",
    { person: id, balances }: PersonBalance
  ) => (
    <PersonRow
      key={id}
      media={<Face id={id} />}
      top={
        type === "debtor"
          ? `${firstName(id)} owes you`
          : `You owe ${firstName(id)}`
      }
      title={
        <span className="grid gap-0.5">
          {balances.map((balance) => (
            <Money key={balance.currency} balance={balance} withFlag />
          ))}
        </span>
      }
      aside={<CellChevron />}
      onClick={() => open("multi-currency", { id, type })}
    />
  );

  return (
    <>
      <Section className="mb-5">
        <SectionContent>
          <ProfileRow
            media={
              <Avatar size={52}>
                <AvatarFallback seed={GROUP.id}>{GROUP.emoji}</AvatarFallback>
              </Avatar>
            }
            title={GROUP.name}
            description={`${GROUP.members} members`}
            onClick={() => push("settings", { id: GROUP.id })}
          />
          <SnapshotsRow id={GROUP.id} />
          <Cell render={<label />}>
            <CellMedia>
              <IconTile color="blue">
                <WandSparklesIcon />
              </IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>Simplify debts</CellTitle>
              <CellCaption>Combine debts to simplify payments</CellCaption>
            </CellContent>
            <CellAction>
              <Switch
                aria-label="Simplify debts"
                checked={simplified}
                onCheckedChange={() => {
                  setDisabling(simplified);
                  setAsking(true);
                }}
              />
            </CellAction>
          </Cell>
        </SectionContent>
      </Section>
      <div className="mx-(--page-x) mb-5 grid grid-cols-2 gap-2.5">
        <Button
          variant="secondary"
          onClick={() => push("record-payment", { group: GROUP.id })}
        >
          <HandCoinsIcon className="size-[22px]" />
          Pay
        </Button>
        <Button onClick={() => push("add-expense", { group: GROUP.id })}>
          <PlusIcon className="size-[22px]" strokeWidth={2.4} />
          Expense
        </Button>
      </div>
      <ViewTabs
        screen="group"
        tabs={[
          {
            value: "balance",
            label: "Balances",
            content: (
              <>
                <ConvertCurrencies />
                <BalanceSection title="🚨 Debts" empty="🔥 You are all settled">
                  {groupBalances(state, -1).map((item) =>
                    row("creditor", item)
                  )}
                </BalanceSection>
                <BalanceSection
                  title="🤑 Collectables"
                  empty="💁 No one owes you"
                >
                  {groupBalances(state, 1).map((item) => row("debtor", item))}
                </BalanceSection>
              </>
            ),
          },
          {
            value: "transaction",
            label: "Transactions",
            content: <TransactionList chat="japan" />,
          },
        ]}
      />
      <Confirm
        open={asking}
        onOpenChange={setAsking}
        title={
          disabling
            ? "⚠️ Disable debt simplification?"
            : "🪄 Enable debt simplification?"
        }
        text={
          disabling
            ? "Reverting to individual debts might complicate the group's balances, make sure to have consulted with the group before proceeding."
            : "We will perform some magic to reduce the number of payments you have to make, while ensuring the net balances remain the same."
        }
        action="OK"
        onConfirm={() => update({ simplified: !disabling })}
      />
    </>
  );
};

const MessagePage = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-[calc(100dvh-220px)] flex-col items-center justify-center">
    {children}
  </div>
);

export const NewUser = () => {
  const { show } = useSnackbar();
  return (
    <MessagePage>
      <PageHeader>
        <PageHeaderMedia>
          <Sticker mood="✨" large />
        </PageHeaderMedia>
        <PageHeaderTitle size="sm">👋 You seem new here</PageHeaderTitle>
        <PageHeaderDescription>
          Get started by talking to the bot.
        </PageHeaderDescription>
      </PageHeader>
      <ol className="text-callout mx-8 grid gap-4">
        {[
          "Click the button below to go to the bot",
          "Tap “Start” to begin the registration process",
          "Once done, come back here to continue",
        ].map((step, index) => (
          <li key={step} className="flex gap-3">
            <Badge
              variant="info"
              aria-hidden
              className="-my-0.5 size-6 font-semibold"
            >
              {index + 1}
            </Badge>
            {step}
          </li>
        ))}
      </ol>
      <NativeButtons>
        <Button
          onClick={() => show({ title: "This opens the bot in Telegram" })}
        >
          Let&apos;s go!
        </Button>
      </NativeButtons>
    </MessagePage>
  );
};

export const InvalidChat = () => (
  <MessagePage>
    <PageHeader>
      <PageHeaderMedia>
        <Sticker mood="❓" large />
      </PageHeaderMedia>
      <PageHeaderTitle size="sm">Group not found</PageHeaderTitle>
      <PageHeaderDescription>
        This group might have been migrated or deleted. Ask the bot for a new
        app link via <span className="text-primary">/start@example_bot</span>
      </PageHeaderDescription>
    </PageHeader>
  </MessagePage>
);

export const PhoneRequest = ({ params }: { params: Params }) => {
  const { back } = useNav();
  const { show } = useSnackbar();
  const [waiting, setWaiting] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const supported = params.supported !== false;

  const save = (message: string) => {
    setWaiting("Updating your profile...");
    timer.current = setTimeout(() => {
      show({ title: message });
      back();
    }, 900);
  };
  const share = () => {
    setWaiting("Requesting contact info...");
    timer.current = setTimeout(() => save("Phone number shared"), 900);
  };

  if (waiting)
    return (
      <MessagePage>
        <Spinner
          className="text-muted-foreground size-9"
          aria-label={waiting}
        />
        <p className="text-muted-foreground mt-3.5">{waiting}</p>
      </MessagePage>
    );
  return (
    <MessagePage>
      <PageHeader>
        <PageHeaderMedia>
          <Sticker mood="✨" large />
        </PageHeaderMedia>
        <PageHeaderTitle size="sm">
          {supported
            ? "📱 Share Your Phone Number"
            : "📱 Phone Number Optional"}
        </PageHeaderTitle>
        <PageHeaderDescription>
          {supported ? "Share" : "We wanted"} your phone number so group members
          can easily access your contact info for payments via PayNow, PayLah,
          and more.
        </PageHeaderDescription>
        {!supported && (
          <PageHeaderDescription className="mt-2">
            Your version of Telegram doesn&apos;t support contact sharing.
          </PageHeaderDescription>
        )}
      </PageHeader>
      <NativeButtons>
        <div className="grid gap-2.5">
          {supported ? (
            <>
              <Button onClick={share}>Share Phone Number</Button>
              <Button
                variant="secondary"
                onClick={() => save("Skipped for now")}
              >
                Skip for now
              </Button>
            </>
          ) : (
            <Button onClick={() => save("Skipped for now")}>Continue</Button>
          )}
        </div>
      </NativeButtons>
    </MessagePage>
  );
};
