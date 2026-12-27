import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useMemo, useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@dko/trpc";
import { Note } from "@repo/wrapped";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { useLastValue } from "@/hooks/useLastValue";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import type { CurrencyMap } from "../Chat/ChatBalanceCell";
import { CounterpartyBalanceSheet } from "../Chat/CounterpartyBalanceSheet";

type Balances =
  inferRouterOutputs<AppRouter>["expenseShare"]["getMyCounterpartyBalances"];

interface SquareNotesProps {
  balances: Balances;
  onChange: () => void;
}

/** The balances of the personal page, each on a piece of paper. */
const SquareNotes = ({ balances, onChange }: SquareNotesProps) => {
  const { counterparties, baseCurrency } = balances;
  const { show } = useSnackbar();
  const [openId, setOpenId] = useState<number | null>(null);
  const { data: currencies } = trpc.currency.getSupportedCurrencies.useQuery(
    {}
  );
  const currencyMap = useMemo<CurrencyMap>(
    () => new Map((currencies ?? []).map((c) => [c.code, c])),
    [currencies]
  );

  const open = counterparties.find((c) => c.userId === openId) ?? null;
  // Settling removes the person from the list. That closes the drawer, which
  // keeps showing them until it is gone.
  const shown = useLastValue(open);

  const biggestFirst = [...counterparties].sort(
    (a, b) => Math.abs(b.totalBaseNet) - Math.abs(a.totalBaseNet)
  );
  return (
    <>
      {biggestFirst.map(({ userId, firstName, totalBaseNet }, index) => {
        const iOwe = totalBaseNet < 0;
        return (
          <Note
            key={userId}
            index={index}
            text={iOwe ? `You owe ${firstName}` : `${firstName} owes you`}
            amount={formatCurrencyWithCode(
              Math.abs(totalBaseNet),
              baseCurrency
            )}
            action={iOwe ? "Settle" : "Nudge"}
            onClick={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              setOpenId(userId);
            }}
          />
        );
      })}
      {shown && (
        <CounterpartyBalanceSheet
          key={shown.userId}
          open={open !== null}
          counterparty={shown}
          baseCurrency={baseCurrency}
          currencyMap={currencyMap}
          onOpenChange={(isOpen) => !isOpen && setOpenId(null)}
          onAfterMutate={onChange}
          onSettled={() => {
            show({ title: `All square with ${shown.firstName}` });
            setOpenId(null);
            onChange();
          }}
        />
      )}
    </>
  );
};

export default SquareNotes;
