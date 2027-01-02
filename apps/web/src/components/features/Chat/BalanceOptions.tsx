import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight, WandSparkles } from "lucide-react";
import { useMemo, useState } from "react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { BalanceOption } from "./BalanceChips";
import { getHint } from "../Spaces/tour/tour";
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
}

/**
 * Ways to make the group's balances simpler, for in `BalanceChips` or a list of
 * settings. Both change them for everyone.
 */
const BalanceOptions = ({
  chatId,
  isSimplified,
  ...handlers
}: BalanceOptionsProps) => {
  // * Hooks =======================================================================================
  const userId = useSignal(initData.user)?.id ?? 0;
  const { show } = useSnackbar();
  const [open, setOpen] = useState<"simplify" | "undo" | "convert" | null>(
    null
  );
  // The walkthrough brought them here: to see it, not to change the group.
  const [onlyLooks, setOnlyLooks] = useState(false);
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

  return (
    <>
      <BalanceOption
        color="blue"
        icon={<WandSparkles />}
        title="Simplify debts"
        caption={
          payments && fewer > 0
            ? `${payments.simplified} ${payments.simplified === 1 ? "payment" : "payments"} instead of ${payments.all}`
            : "No fewer payments right now"
        }
        isOn={isSimplified}
        // It changes for the whole group, so both ways ask first.
        onSelect={() => {
          const isHint = getHint() === "simplify";
          setOnlyLooks(isHint);
          setOpen(isSimplified && !isHint ? "undo" : "simplify");
        }}
        chip={
          isSimplified
            ? { name: "Simplified", done: true, "data-tour": "simplify" }
            : {
                "data-tour": "simplify",
                name: "Simplify",
                state: "Off",
                change:
                  payments && fewer > 0
                    ? [payments.all, payments.simplified]
                    : undefined,
              }
        }
      />
      {currencies.length > 0 && (
        <BalanceOption
          color="green"
          icon={<ArrowLeftRight />}
          title={
            offersConvert
              ? `Convert all to ${baseCurrency}`
              : "Convert currencies"
          }
          caption={
            !offersConvert
              ? `It is all in ${baseCurrency}`
              : amounts
                ? `${short(amounts.from, amounts.currency)} becomes ${short(amounts.to, baseCurrency)}`
                : `No more ${foreign.slice(0, 2).join(", ")}${foreign.length > 2 ? ` +${foreign.length - 2}` : ""}`
          }
          onSelect={() => setOpen("convert")}
          chip={
            offersConvert
              ? {
                  name: "Convert",
                  change: [
                    foreign.length > 1
                      ? `${foreign[0]} +${foreign.length - 1}`
                      : foreign[0],
                    baseCurrency,
                  ],
                }
              : undefined
          }
        />
      )}

      <SimplifyDebtsDrawer
        open={open === "simplify"}
        onlyLooks={onlyLooks}
        payments={fewer > 0 ? payments : undefined}
        isForLater={!!payments && fewer <= 0}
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
