import "@repo/wrapped/hand.css";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowRight, ChevronDown, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { prefersCalm, preloadBanana } from "@repo/wrapped/Banana";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { trpc } from "@/utils/trpc";
import BananaPeek from "../Moments/BananaPeek";
import type { Conversion } from "../Moments/useConversionMoment";
import CurrencyCoin, { type CoinCurrency } from "./CurrencyCoin";

/** The coin is in the air for this long after the group is converted. */
const LANDS_MS = 700;
/** Then there is time to read, and it closes itself. A tap is faster. */
const CLOSES_MS = 1500;

export interface ConversionHandlers {
  /** Right before it changes the balances. */
  onStart: () => void;
  onFailed: () => void;
  /** It worked, and the drawer closes. `refreshed`: the balances are there. */
  onConverted: (conversion: Conversion, refreshed: Promise<unknown>) => void;
}

interface ConvertCurrenciesDrawerProps extends ConversionHandlers {
  chatId: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  baseCurrency: string;
  /** Those used in this group, with the base currency last. */
  currencies: string[];
}

const ConvertCurrenciesDrawer = ({
  chatId,
  open,
  onOpenChange,
  baseCurrency,
  currencies,
  onStart,
  onFailed,
  onConverted,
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
  // Kept from here on: the currencies behind it change when it is done.
  const [running, setRunning] = useState<Conversion>();
  const [refreshed, setRefreshed] = useState<Promise<unknown>>();

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: supported } = trpc.currency.getSupportedCurrencies.useQuery({});

  const from = currencies.includes(fromCode)
    ? fromCode
    : (currencies[0] ?? baseCurrency);
  // The base currency has no usual one to go to, so that is asked.
  const to = [toCode, baseCurrency].find((code) => code && code !== from);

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
    onSuccess: () => {
      trpcUtils.currency.getCurrenciesWithBalance.invalidate({
        userId,
        chatId,
      });
      trpcUtils.expense.getAllExpensesByChat.invalidate({ chatId });
      trpcUtils.settlement.getAllSettlementsByChat.invalidate({ chatId });
      trpcUtils.debtTransfer.getAllByChat.invalidate();
      setRefreshed(
        Promise.all([
          trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ userId, chatId }),
          trpcUtils.chat.getCreditorsMultiCurrency.invalidate({
            userId,
            chatId,
          }),
          trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId }),
        ])
      );
    },
    onError: (error) => {
      setRunning(undefined);
      onFailed();
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: error.message || "Conversion failed" });
    },
  });

  const handleConvert = () => {
    if (!to) return;
    onStart();
    setRunning({ from, to });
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

  const close = () => {
    if (running) {
      if (!refreshed) return;
      onConverted(running, refreshed);
    }
    onOpenChange(false);
  };
  const pick = (side: "from" | "to") => () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    setChoosing(side);
    setPicking(true);
  };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={(next) => (next ? onOpenChange(true) : close())}
      onOpenChangeComplete={(isOpen) => {
        if (isOpen) return;
        setRunning(undefined);
        setRefreshed(undefined);
        setFromCode("");
        setToCode("");
      }}
      title="Convert currencies"
    >
      <DrawerBody>
        {/* Keeps its place under the coin, so that the drawer does not jump. */}
        <div className={cn(running && "invisible")} inert={!!running}>
          <Section className="mb-4">
            <SectionContent className="relative grid grid-cols-2">
              <CurrencyChoice
                label="Change all"
                currency={currency(from)}
                onClick={currencies.length > 1 ? pick("from") : undefined}
              />
              <CurrencyChoice
                label="into"
                currency={to ? currency(to) : undefined}
                onClick={pick("to")}
              />
              <ArrowRight
                aria-hidden
                className="text-muted-foreground pointer-events-none absolute left-1/2 top-[52px] size-6 -translate-x-1/2"
              />
            </SectionContent>
          </Section>
          <p className="text-callout text-muted-foreground mx-8 mb-1 text-balance text-center">
            {to
              ? `Every ${from} amount so far becomes ${to}, for everyone in this group, at today's rate.`
              : `Choose what every ${from} amount in this group becomes.`}
          </p>
        </div>
      </DrawerBody>
      <DrawerFooter className={cn(running && "invisible")} inert={!!running}>
        {to ? (
          <Button onClick={() => setAsking(true)}>
            Convert {from} to {to}
          </Button>
        ) : (
          <Button onClick={pick("to")}>Choose a currency</Button>
        )}
      </DrawerFooter>
      {running && (
        <Stage
          from={currency(running.from)}
          to={currency(running.to)}
          open={open}
          done={!!refreshed}
          onClose={close}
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
            ? currencies
            : [...new Set([baseCurrency, ...currencies])].filter(
                (code) => code !== from
              )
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
  /** Left out when it is still to be chosen. */
  currency?: CoinCurrency;
  /** Left out when there is nothing else to choose. */
  onClick?: () => void;
}

const CurrencyChoice = ({ label, currency, onClick }: CurrencyChoiceProps) => (
  <button
    type="button"
    aria-label={`${label} ${currency?.name ?? "which currency?"}`}
    disabled={!onClick}
    onClick={onClick}
    className="focus-visible:ring-primary/60 active:enabled:bg-foreground/5 rounded-card grid justify-items-center gap-1.5 px-3 pb-2 pt-3 outline-none focus-visible:ring-[3px] focus-visible:ring-inset"
  >
    <span className="text-footnote text-muted-foreground">{label}</span>
    {/* A new flag flips in, so it is clear which one changed. */}
    <span key={currency?.code} className="motion-safe:animate-flip-in block">
      {currency ? (
        <CurrencyFlag {...currency} size={56} />
      ) : (
        <span className="border-muted-foreground/40 text-muted-foreground grid size-14 place-items-center rounded-full border-2 border-dashed">
          <Plus aria-hidden className="size-6" />
        </span>
      )}
    </span>
    <span className="text-body flex items-center gap-1 font-semibold">
      {currency?.code ?? "Choose"}
      {onClick && (
        <ChevronDown aria-hidden className="text-muted-foreground size-4" />
      )}
    </span>
  </button>
);

interface StageProps {
  from: CoinCurrency;
  to: CoinCurrency;
  open: boolean;
  done: boolean;
  onClose: () => void;
}

/** The coin that turns one currency into the other. */
const Stage = ({ from, to, open, done, onClose }: StageProps) => {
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
    if (!landed || !open) return;
    const timer = setTimeout(onClose, CLOSES_MS);
    return () => clearTimeout(timer);
    // Counts from the landing, whatever renders after it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [landed, open]);

  return (
    <div
      className="absolute inset-x-0 bottom-0 top-16 flex flex-col items-center justify-center gap-3 pt-8"
      onClick={landed && open ? onClose : undefined}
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
      <p role="status" className="flex h-9 items-center">
        {landed ? (
          <span className="motion-safe:animate-tag font-[Gaegu,'Comic_Sans_MS',cursive] text-[26px]/8 font-bold">
            Bye {from.code}, hello {to.code}!
          </span>
        ) : (
          <span className="text-callout text-muted-foreground">
            Converting {from.code} to {to.code}...
          </span>
        )}
      </p>
    </div>
  );
};

export default ConvertCurrenciesDrawer;
