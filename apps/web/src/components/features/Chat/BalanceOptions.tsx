import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight, Check, WandSparkles } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import { cn } from "@/utils/cn";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import ConvertCurrenciesDrawer, {
  type ConversionHandlers,
} from "./ConvertCurrenciesDrawer";
import SimplifyDebtsDrawer from "./SimplifyDebtsDrawer";
import { useBalanceResults } from "./useBalanceResults";

/** Whole amounts without the cents, to fit in half the width. */
const short = (amount: number, currency: string) =>
  formatCurrencyWithCode(amount, currency).replace(/\.00$/, "");

interface ResultTileProps {
  color: IconTileColor;
  icon: ReactNode;
  /** What it does, in a word. */
  name: string;
  /** What that gives this group. */
  result: string;
  detail?: string;
  /** The only one, so on one line across the page. */
  wide: boolean;
  onClick: () => void;
}

const ResultTile = ({
  color,
  icon,
  name,
  result,
  detail,
  wide,
  onClick,
}: ResultTileProps) => (
  <button
    type="button"
    aria-haspopup="dialog"
    onClick={() => {
      hapticFeedback.impactOccurred.ifAvailable("light");
      onClick();
    }}
    className={cn(
      "bg-muted/50 flex min-w-0 flex-1 rounded-2xl p-3 text-left transition-transform active:scale-[0.97] motion-reduce:transition-none",
      wide ? "items-center gap-3" : "flex-col gap-1.5"
    )}
  >
    <span className="text-footnote text-muted-foreground flex items-center gap-1.5">
      <IconTile
        color={color}
        className={wide ? "rounded-full" : "size-5 rounded-full [&>svg]:size-3"}
      >
        {icon}
      </IconTile>
      {!wide && name}
    </span>
    <span className="grid min-w-0">
      <span className="text-callout font-semibold">{result}</span>
      {(wide || detail) && (
        <span className="text-footnote text-muted-foreground tabular-nums">
          {wide && (detail ? `${name}: ${detail}` : name)}
          {!wide && detail}
        </span>
      )}
    </span>
  </button>
);

interface BalanceOptionsProps extends ConversionHandlers {
  chatId: number;
  isSimplified: boolean;
  /**
   * `results` is above the balances, and only offers what changes them now.
   * `settings` always has both.
   */
  variant?: "results" | "settings";
}

/** Ways to make the group's balances simpler. Both change them for everyone. */
const BalanceOptions = ({
  chatId,
  isSimplified,
  variant = "results",
  ...handlers
}: BalanceOptionsProps) => {
  // * Hooks =======================================================================================
  const userId = useSignal(initData.user)?.id ?? 0;
  const { show } = useSnackbar();
  const [open, setOpen] = useState<"simplify" | "undo" | "convert" | null>(
    null
  );
  const closes = (isOpen: boolean) => !isOpen && setOpen(null);

  // * Queries =====================================================================================
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: withBalance } = trpc.currency.getCurrenciesWithBalance.useQuery(
    { userId, chatId },
    { enabled: !!userId }
  );
  const baseCurrency = chat?.baseCurrency;
  const results = useBalanceResults(chatId, baseCurrency);
  // The usual currency goes last: mostly the others are converted into it.
  // First are those someone still has to pay.
  const currencies = useMemo(
    () =>
      (withBalance ?? [])
        .map(({ currency }) => currency.code)
        .sort(
          (a, b) =>
            Number(a === baseCurrency) - Number(b === baseCurrency) ||
            Number(results.foreign.includes(b)) -
              Number(results.foreign.includes(a))
        ),
    [withBalance, baseCurrency, results.foreign]
  );

  // * Mutations ===================================================================================
  const utils = trpc.useUtils();
  const updateChat = trpc.chat.updateChat.useMutation({
    onMutate: ({ debtSimplificationEnabled }) => {
      if (debtSimplificationEnabled === undefined) return;
      void utils.chat.getChat.cancel({ chatId });
      utils.chat.getChat.setData(
        { chatId },
        (chat) => chat && { ...chat, debtSimplificationEnabled }
      );
    },
    onSettled: () => utils.chat.getChat.invalidate({ chatId }),
    onError: (error) => {
      console.error("Error updating chat debt simplification", error.message);
      show({
        title:
          "Something went wrong updating debt simplification, please try again later.",
      });
    },
  });
  const toggleSimplified = () => {
    updateChat.mutate({ chatId, debtSimplificationEnabled: !isSimplified });
    hapticFeedback.notificationOccurred.ifAvailable("success");
  };

  if (!userId || !baseCurrency) return null;

  const { payments, foreign, amounts } = results;
  const fewer = payments ? payments.all - payments.simplified : 0;
  const offersSimplify = isSimplified || fewer > 0;
  const offersConvert = foreign.length > 0;

  return (
    <>
      {variant === "settings" ? (
        <Section>
          <SectionHeader>Balances</SectionHeader>
          <SectionContent>
            <Cell render={<label />}>
              <CellMedia>
                <IconTile color="blue">
                  <WandSparkles />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Simplify debts</CellTitle>
                <CellCaption>Fewer payments for everyone</CellCaption>
              </CellContent>
              <CellAction>
                <Switch
                  aria-label="Simplify debts"
                  checked={isSimplified}
                  onCheckedChange={() =>
                    setOpen(isSimplified ? "undo" : "simplify")
                  }
                />
              </CellAction>
            </Cell>
            {currencies.length > 0 && (
              <Cell
                render={
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    onClick={() => {
                      hapticFeedback.impactOccurred.ifAvailable("light");
                      setOpen("convert");
                    }}
                  />
                }
              >
                <CellMedia>
                  <IconTile color="green">
                    <ArrowLeftRight />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>Convert currencies</CellTitle>
                </CellContent>
                <CellChevron />
              </Cell>
            )}
          </SectionContent>
        </Section>
      ) : (
        results.isReady &&
        (offersSimplify || offersConvert) && (
          <Section className="starting:opacity-0 mb-6 px-4 transition-opacity duration-300">
            <h2 className="text-footnote text-muted-foreground mb-2">
              For everyone in this group
            </h2>
            <div className="flex gap-2">
              {offersSimplify && (
                <ResultTile
                  wide={!(offersSimplify && offersConvert)}
                  color="blue"
                  icon={
                    isSimplified ? (
                      <Check strokeWidth={3.5} />
                    ) : (
                      <WandSparkles strokeWidth={2.4} />
                    )
                  }
                  name={isSimplified ? "Simplified" : "Simplify"}
                  result={
                    fewer > 0
                      ? `${fewer} fewer ${fewer === 1 ? "payment" : "payments"}`
                      : "As few payments as possible"
                  }
                  detail={
                    payments && fewer > 0
                      ? `${payments.simplified} instead of ${payments.all}`
                      : undefined
                  }
                  onClick={() => setOpen(isSimplified ? "undo" : "simplify")}
                />
              )}
              {offersConvert && (
                <ResultTile
                  wide={!(offersSimplify && offersConvert)}
                  color="green"
                  icon={<ArrowLeftRight strokeWidth={2.4} />}
                  name="Convert"
                  result={`All in ${baseCurrency}`}
                  detail={
                    amounts
                      ? `${short(amounts.from, amounts.currency)} is ${short(amounts.to, baseCurrency)}`
                      : `No more ${foreign.slice(0, 2).join(", ")}${foreign.length > 2 ? ` +${foreign.length - 2}` : ""}`
                  }
                  onClick={() => setOpen("convert")}
                />
              )}
            </div>
          </Section>
        )
      )}

      <SimplifyDebtsDrawer
        open={open === "simplify"}
        payments={fewer > 0 ? payments : undefined}
        onOpenChange={closes}
        onConfirm={toggleSimplified}
      />
      <ConfirmDialog
        open={open === "undo"}
        onOpenChange={closes}
        title="⚠️ Disable debt simplification?"
        description="Reverting to individual debts might complicate the group's balances, make sure to have consulted with the group before proceeding."
        action="OK"
        onConfirm={toggleSimplified}
      />
      {/* Stays when nothing is left to convert, to finish what it shows. */}
      <ConvertCurrenciesDrawer
        chatId={chatId}
        open={open === "convert"}
        onOpenChange={closes}
        baseCurrency={baseCurrency}
        currencies={currencies}
        {...handlers}
      />
    </>
  );
};

export default BalanceOptions;
