import "@repo/wrapped/hand.css";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowDown } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Section, SectionContent } from "@repo/ui/components/section";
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

const balanceText = (net: number) =>
  net > 0 ? "You get back" : net < 0 ? "You owe" : "You are settled";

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
          <Section className="mb-0">
            <SectionContent>
              <CurrencyRow
                label="From"
                currency={currency(from)}
                net={net}
                amount={formatCurrencyWithCode(net, from)}
                onClick={foreign.length > 1 ? pick("from") : undefined}
              />
            </SectionContent>
          </Section>
          <div className="relative z-10 -my-2 flex items-center gap-2.5 px-8">
            <span className="bg-primary text-primary-foreground ring-background grid size-8 flex-none place-items-center rounded-full ring-4">
              <ArrowDown aria-hidden className="size-4" />
            </span>
            <span className="text-footnote text-muted-foreground py-4 tabular-nums">
              {rate ? (
                `${rateText(from, to, rate)} today`
              ) : noRate ? (
                `No rate from ${from} to ${to} right now`
              ) : (
                <Skeleton className="h-3.5 w-32" />
              )}
            </span>
          </div>
          <Section className="mb-3">
            <SectionContent>
              <CurrencyRow
                label="To"
                currency={currency(to)}
                net={net}
                amount={
                  after !== undefined ? (
                    formatCurrencyWithCode(after, to)
                  ) : noRate ? (
                    "–"
                  ) : (
                    <Skeleton className="h-5 w-20" />
                  )
                }
                onClick={pick("to")}
              />
            </SectionContent>
          </Section>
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

interface CurrencyRowProps {
  label: string;
  currency: CoinCurrency;
  net: number;
  amount: ReactNode;
  onClick?: () => void;
}

const CurrencyRow = ({
  label,
  currency,
  net,
  amount,
  onClick,
}: CurrencyRowProps) => (
  <Cell
    render={
      onClick && (
        <button
          type="button"
          aria-label={`${label} ${currency.name}`}
          onClick={onClick}
        />
      )
    }
  >
    <CellMedia variant="avatar">
      {/* A new flag flips in, so it is clear which one changed. */}
      <span key={currency.code} className="motion-safe:animate-flip-in block">
        <CurrencyFlag {...currency} />
      </span>
    </CellMedia>
    <CellContent>
      <CellTitle>{currency.code}</CellTitle>
      <CellDescription>{currency.name}</CellDescription>
    </CellContent>
    <CellAction className="flex-col items-end gap-0">
      <span className="text-caption text-muted-foreground">
        {balanceText(net)}
      </span>
      {net !== 0 && (
        <span
          className={cn(
            "text-body font-semibold tabular-nums",
            balanceTone(net)
          )}
        >
          {amount}
        </span>
      )}
    </CellAction>
    {onClick && <CellChevron />}
  </Cell>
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
