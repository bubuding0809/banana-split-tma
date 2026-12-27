import "@repo/wrapped/hand.css";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { prefersCalm, preloadBanana } from "@repo/wrapped/Banana";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { formatCurrencyWithCode, toDecimal, toNumber } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import BananaPeek from "../Moments/BananaPeek";
import { balanceTone } from "./BalanceAmount";
import CurrencyCoin, { type CoinCurrency } from "./CurrencyCoin";

/** The coin is in the air for this long after the group is converted. */
const LANDS_MS = 700;
/** Then there is time to read, and it closes itself. A tap is faster. */
const CLOSES_MS = 2600;

interface Conversion {
  from: CoinCurrency;
  to: CoinCurrency;
  /** What it does to your own balance. Zero when there is none. */
  before: number;
  after: number;
}

interface ConvertCurrenciesDrawerProps {
  chatId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  baseCurrency: string;
  /** The other currencies in this group, with your balance in each. */
  foreign: { code: string; net: number }[];
}

/** "1 SGD = 114.9 JPY". Whichever way around gives the larger number. */
const rateText = (from: string, to: string, rate: number) => {
  const format = (value: number) =>
    new Intl.NumberFormat("en", { maximumSignificantDigits: 4 }).format(value);
  return rate >= 1
    ? `1 ${from} = ${format(rate)} ${to}`
    : `1 ${to} = ${format(toNumber(toDecimal(1).div(rate)))} ${from}`;
};

const countText = (counts: [number, string][]) =>
  new Intl.ListFormat("en").format(
    counts
      .filter(([count]) => count > 0)
      .map(([count, noun]) => `${count} ${noun}${count === 1 ? "" : "s"}`)
  );

const ConvertCurrenciesDrawer = ({
  chatId,
  open,
  onOpenChange,
  baseCurrency,
  foreign,
}: ConvertCurrenciesDrawerProps) => {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const trpcUtils = trpc.useUtils();
  const { show } = useSnackbar();

  const [fromCode, setFromCode] = useState("");
  const [toCode, setToCode] = useState("");
  const [choosing, setChoosing] = useState<"from" | "to">("to");
  const [picking, setPicking] = useState(false);
  const [asking, setAsking] = useState(false);
  // Kept from here on: the balances behind it change when it is done.
  const [running, setRunning] = useState<Conversion>();
  const [result, setResult] = useState<string>();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: supported } = trpc.currency.getSupportedCurrencies.useQuery({});

  const source = foreign.find(({ code }) => code === fromCode) ?? foreign[0];
  const from = source?.code ?? "";
  const to = toCode && toCode !== from ? toCode : baseCurrency;
  const net = source?.net ?? 0;

  const { data: rateData, isError: noRate } =
    trpc.currency.getCurrentRate.useQuery(
      { baseCurrency: from, targetCurrency: to },
      { enabled: open && !!from && !running }
    );
  const rate = rateData?.rate;
  const after = rate && toNumber(toDecimal(net).mul(rate));

  const currency = (code: string): CoinCurrency =>
    supported?.find((option) => option.code === code) ?? {
      code,
      name: code,
      flagEmoji: "",
      countryCode: "XX",
    };

  useEffect(() => {
    if (open) preloadBanana("cash");
  }, [open]);

  const convert = trpc.expense.convertCurrencyBulk.useMutation({
    onSuccess: (converted) => {
      setResult(
        countText([
          [converted.convertedExpenses, "expense"],
          [converted.convertedSettlements, "payment"],
          [converted.convertedTransfers, "transfer"],
        ])
      );
      // Everything that shows an amount of this group.
      trpcUtils.currency.getCurrenciesWithBalance.invalidate({
        userId,
        chatId,
      });
      trpcUtils.expense.getAllExpensesByChat.invalidate({ chatId });
      trpcUtils.settlement.getAllSettlementsByChat.invalidate({ chatId });
      trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ userId, chatId });
      trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ userId, chatId });
      trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId });
      trpcUtils.debtTransfer.getAllByChat.invalidate();
    },
    onError: (error) => {
      setRunning(undefined);
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: error.message || "Conversion failed" });
    },
  });

  const handleConvert = () => {
    if (after === undefined) return;
    setResult(undefined);
    setRunning({ from: currency(from), to: currency(to), before: net, after });
    convert.mutate({
      chatId,
      fromCurrency: from,
      toCurrency: to,
      userId,
      // The server posts it only in groups, and only when something changed.
      sendNotification: true,
      actorName: tUserData?.firstName,
      actorUsername: tUserData?.username,
      threadId: chat?.threadId,
    });
  };

  const converting = !!running && result === undefined;
  const pick = (side: "from" | "to") => () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    setChoosing(side);
    setPicking(true);
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => !converting && onOpenChange(next)}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        setRunning(undefined);
        setResult(undefined);
        setFromCode("");
        setToCode("");
      }}
      title="Convert currencies"
    >
      <DrawerBody>
        {/* Keeps its place under the coin, so that the drawer does not jump. */}
        <div className={cn(running && "invisible")} inert={!!running}>
          {/* The choice. What it does is in a section of its own below. */}
          <Section>
            <SectionContent className="relative grid grid-cols-2">
              <CurrencyChoice
                label="Change all"
                currency={currency(from)}
                onClick={foreign.length > 1 ? pick("from") : undefined}
              />
              <CurrencyChoice
                label="into"
                currency={currency(to)}
                onClick={pick("to")}
              />
              <ArrowRight
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute left-1/2 top-[52px] size-6 -translate-x-1/2"
              />
              <p className="text-footnote text-muted-foreground col-span-2 flex justify-center pb-3 tabular-nums">
                {rate ? (
                  `${rateText(from, to, rate)} today`
                ) : noRate ? (
                  `No rate from ${from} to ${to} right now`
                ) : (
                  <Skeleton className="h-4 w-32" />
                )}
              </p>
            </SectionContent>
          </Section>
          {net !== 0 && (
            <Section className="mb-3">
              <SectionHeader>
                {net > 0 ? "What you get back" : "What you owe"}
              </SectionHeader>
              <SectionContent className="flex items-center justify-between gap-2 px-4 py-2.5 tabular-nums">
                <span>
                  <span className="text-caption text-muted-foreground block">
                    Now
                  </span>
                  {formatCurrencyWithCode(net, from)}
                </span>
                <ArrowRight
                  aria-hidden
                  className="text-muted-foreground size-4 flex-none"
                />
                <span className="text-right">
                  <span className="text-caption text-muted-foreground block">
                    After
                  </span>
                  {after !== undefined ? (
                    <span className={cn("font-semibold", balanceTone(net))}>
                      {formatCurrencyWithCode(after, to)}
                    </span>
                  ) : noRate ? (
                    "–"
                  ) : (
                    <Skeleton className="h-5 w-20" />
                  )}
                </span>
              </SectionContent>
            </Section>
          )}
          <p className="text-footnote text-muted-foreground mx-8 mb-1 text-balance">
            Changes every {from} expense, payment and transfer in this group,
            for everyone.
          </p>
        </div>
      </DrawerBody>
      <DrawerFooter className={cn(running && "invisible")} inert={!!running}>
        <Button disabled={!rate} onClick={() => setAsking(true)}>
          Convert {from} to {to}
        </Button>
      </DrawerFooter>
      {running && (
        <Stage
          {...running}
          result={result}
          onClose={() => onOpenChange(false)}
        />
      )}

      <CurrencyDrawer
        open={picking}
        onOpenChange={setPicking}
        selectedCurrency={choosing === "from" ? from : to}
        onCurrencySelect={(code) => {
          if (choosing === "from") setFromCode(code);
          else if (code !== from) setToCode(code);
        }}
        featuredCurrencies={
          choosing === "from"
            ? foreign.map(({ code }) => code)
            : [
                baseCurrency,
                ...foreign
                  .map(({ code }) => code)
                  .filter((code) => code !== from),
              ]
        }
        showRecentlyUsed={false}
        showOthers={choosing === "to"}
        footerMessage={
          choosing === "from"
            ? "The currencies in this group"
            : `What should every ${from} amount become?`
        }
      />
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={`Convert all ${from} to ${to}?`}
        description="Everyone in this group will see the new amounts. This cannot be undone."
        action="Convert"
        onConfirm={handleConvert}
      />
    </TelegramDrawer>
  );
};

interface CurrencyChoiceProps {
  label: string;
  currency: CoinCurrency;
  /** Left out when there is nothing else to choose. */
  onClick?: () => void;
}

const CurrencyChoice = ({ label, currency, onClick }: CurrencyChoiceProps) => (
  <button
    type="button"
    aria-label={`${label} ${currency.name}`}
    disabled={!onClick}
    onClick={onClick}
    className="focus-visible:ring-primary/60 active:enabled:bg-foreground/5 rounded-card grid justify-items-center gap-1.5 px-3 pb-2 pt-3 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
  >
    <span className="text-footnote text-muted-foreground">{label}</span>
    {/* A new flag flips in, so it is clear which one changed. */}
    <span key={currency.code} className="motion-safe:animate-flip-in block">
      <CurrencyFlag {...currency} size={56} />
    </span>
    <span className="text-body flex items-center gap-1 font-semibold">
      {currency.code}
      {onClick && (
        <ChevronDown aria-hidden className="text-muted-foreground size-4" />
      )}
    </span>
  </button>
);

interface StageProps extends Conversion {
  /** What was converted, in words. Undefined while it is still busy. */
  result?: string;
  onClose: () => void;
}

/** The coin that turns one currency into the other. */
const Stage = ({ from, to, before, after, result, onClose }: StageProps) => {
  const done = result !== undefined;
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(
      () => {
        setLanded(true);
        hapticFeedback.notificationOccurred.ifAvailable("success");
      },
      prefersCalm() ? 0 : LANDS_MS
    );
    return () => clearTimeout(timer);
  }, [done]);

  useEffect(() => {
    if (!landed) return;
    const timer = setTimeout(onClose, CLOSES_MS);
    return () => clearTimeout(timer);
    // Counts from the landing, whatever renders after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed]);

  return (
    <div
      className="absolute inset-x-0 bottom-0 top-16 flex flex-col items-center justify-center gap-3 pt-8"
      onClick={landed ? onClose : undefined}
    >
      <div className="relative">
        {landed && (
          <BananaPeek
            name="cash"
            stays
            className="bottom-[104px] left-1/2 z-0 size-20 -translate-x-1/2"
          />
        )}
        <div className="relative z-10">
          <CurrencyCoin from={from} to={to} done={done} />
        </div>
      </div>
      <div
        role="status"
        className="grid justify-items-center gap-1 text-center"
      >
        {landed ? (
          <>
            <p className="motion-safe:animate-tag font-[Gaegu,'Comic_Sans_MS',cursive] text-[26px]/8 font-bold">
              {result
                ? `Bye ${from.code}, hello ${to.code}!`
                : "Nothing to convert"}
            </p>
            {result && before !== 0 && (
              <p className="text-body font-semibold tabular-nums">
                <span className="text-muted-foreground struck font-normal [--strike-delay:0.15s]">
                  <span data-amount>
                    {formatCurrencyWithCode(before, from.code)}
                  </span>
                </span>{" "}
                <span className={balanceTone(after)}>
                  {formatCurrencyWithCode(after, to.code)}
                </span>
              </p>
            )}
            {result && (
              <p className="text-footnote text-muted-foreground">
                {result} converted
              </p>
            )}
          </>
        ) : (
          <p className="text-callout text-muted-foreground">
            Converting {from.code} to {to.code}...
          </p>
        )}
      </div>
    </div>
  );
};

export default ConvertCurrenciesDrawer;
