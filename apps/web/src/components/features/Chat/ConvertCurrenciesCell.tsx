import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ArrowLeftRight, ChevronDown } from "lucide-react";
import { useMemo, useState } from "react";
import { ChipButton } from "@repo/ui/components/chip-group";
import { Separator } from "@repo/ui/components/separator";
import { sumDecimals, toNumber } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import ConvertCurrenciesDrawer from "./ConvertCurrenciesDrawer";

interface Props {
  chatId: number;
}

export default function ConvertCurrenciesCell({ chatId }: Props) {
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;
  const [open, setOpen] = useState(false);

  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: currencies } = trpc.currency.getCurrenciesWithBalance.useQuery(
    { userId, chatId },
    { enabled: !!userId }
  );

  const baseCurrency = chat?.baseCurrency;
  const foreign = useMemo(
    () =>
      baseCurrency
        ? (currencies ?? [])
            .filter(({ currency }) => currency.code !== baseCurrency)
            .map(({ currency, debtors, creditors }) => ({
              ...currency,
              // Creditors are negative: it is what you owe them.
              net: toNumber(
                sumDecimals(
                  [...debtors, ...creditors].map(({ balance }) => balance)
                ).toDecimalPlaces(2)
              ),
            }))
        : [],
    [currencies, baseCurrency]
  );

  if (!userId || !baseCurrency) return null;

  return (
    <>
      {foreign.length > 0 && (
        // Sticks above the balances, like the filters of the transactions.
        <div className="bg-background sticky top-0 z-10 mb-3">
          <div className="px-4 pb-3 pt-[5px]">
            <ChipButton
              variant="card"
              className="w-full"
              aria-haspopup="dialog"
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                setOpen(true);
              }}
            >
              <ArrowLeftRight aria-hidden />
              Convert currencies
              <span className="text-body ml-auto">
                {foreign
                  .slice(0, 4)
                  .map(({ flagEmoji }) => flagEmoji)
                  .join(" ")}
              </span>
              <ChevronDown aria-hidden />
            </ChipButton>
          </div>
          <Separator />
        </div>
      )}
      {/* Stays when nothing is left to convert, to finish what it shows. */}
      <ConvertCurrenciesDrawer
        chatId={chatId}
        open={open}
        onOpenChange={setOpen}
        baseCurrency={baseCurrency}
        foreign={foreign}
      />
    </>
  );
}
