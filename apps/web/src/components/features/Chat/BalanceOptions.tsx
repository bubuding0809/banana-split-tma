import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight, Check, WandSparkles } from "lucide-react";
import { useMemo, useState } from "react";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { IconTile } from "@repo/ui/components/icon-tile";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { Switch } from "@repo/ui/components/switch";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { cn } from "@/utils/cn";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import ConvertCurrenciesDrawer, {
  type ConversionHandlers,
} from "./ConvertCurrenciesDrawer";
import SimplifyDebtsDrawer from "./SimplifyDebtsDrawer";
import { useBalanceResults } from "./useBalanceResults";

/** Whole amounts without the cents, to fit on one line. */
const short = (amount: number, currency: string) =>
  formatCurrencyWithCode(amount, currency).replace(/\.00$/, "");

interface BalanceOptionsProps extends ConversionHandlers {
  chatId: number;
  isSimplified: boolean;
  /**
   * `button` opens them, and is there only when one would change something, or
   * when debts are simplified. `settings` always has them.
   */
  variant?: "button" | "settings";
}

/** Ways to make the group's balances simpler. Both change them for everyone. */
const BalanceOptions = ({
  chatId,
  isSimplified,
  variant = "button",
  ...handlers
}: BalanceOptionsProps) => {
  // * Hooks =======================================================================================
  const userId = useSignal(initData.user)?.id ?? 0;
  const { show } = useSnackbar();
  const [open, setOpen] = useState<
    "options" | "simplify" | "undo" | "convert" | null
  >(null);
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
  const offersConvert = foreign.length > 0;
  const canTidy = offersConvert || (!isSimplified && fewer > 0);

  const options = (
    <SectionContent>
      <Cell render={<label />}>
        <CellMedia>
          <IconTile color="blue">
            <WandSparkles />
          </IconTile>
        </CellMedia>
        <CellContent>
          <CellTitle>Simplify debts</CellTitle>
          <CellCaption>
            {payments && fewer > 0
              ? `${payments.simplified} ${payments.simplified === 1 ? "payment" : "payments"} instead of ${payments.all}`
              : "No fewer payments right now"}
          </CellCaption>
        </CellContent>
        <CellAction>
          <Switch
            aria-label="Simplify debts"
            checked={isSimplified}
            onCheckedChange={() => setOpen(isSimplified ? "undo" : "simplify")}
          />
        </CellAction>
      </Cell>
      {(variant === "settings" ? currencies.length > 0 : offersConvert) && (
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
            <CellTitle>
              {offersConvert
                ? `Convert all to ${baseCurrency}`
                : "Convert currencies"}
            </CellTitle>
            {offersConvert && (
              <CellCaption>
                {amounts
                  ? `${short(amounts.from, amounts.currency)} becomes ${short(amounts.to, baseCurrency)}`
                  : `No more ${foreign.slice(0, 2).join(", ")}${foreign.length > 2 ? ` +${foreign.length - 2}` : ""}`}
              </CellCaption>
            )}
          </CellContent>
          <CellChevron />
        </Cell>
      )}
    </SectionContent>
  );

  return (
    <>
      {variant === "settings" ? (
        <Section>
          <SectionHeader>Balances</SectionHeader>
          {options}
        </Section>
      ) : (
        <>
          {results.isReady && (canTidy || isSimplified) && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                setOpen("options");
              }}
              className={cn(
                "text-footnote starting:opacity-0 relative flex h-7 items-center gap-1.5 rounded-full font-medium transition-[opacity,scale] duration-200 before:absolute before:-inset-2 active:scale-[0.97] motion-reduce:transition-none",
                canTidy ? "bg-muted px-2.5" : "text-muted-foreground"
              )}
            >
              {canTidy ? (
                <WandSparkles className="text-primary size-3.5" />
              ) : (
                <Check className="text-primary size-3.5" strokeWidth={3} />
              )}
              {canTidy ? "Tidy up" : "Simplified"}
            </button>
          )}
          <TelegramDrawer
            open={open === "options"}
            onOpenChange={closes}
            title="Tidy up"
          >
            <DrawerBody>
              <Section className="mb-4">{options}</Section>
              <p className="text-callout text-muted-foreground mx-8 mb-1 text-balance text-center">
                {offersConvert ? "Both change" : "This changes"} the balances
                for everyone in this group.
              </p>
            </DrawerBody>
          </TelegramDrawer>
        </>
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
