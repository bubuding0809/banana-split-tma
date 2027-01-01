import { initData, useSignal } from "@telegram-apps/sdk-react";
import { Decimal } from "decimal.js";
import { useMemo } from "react";
import { trpc } from "@/utils/trpc";

/** What simplifying and converting give this group, before either is done. */
export const useBalanceResults = (chatId: number, baseCurrency?: string) => {
  const userId = useSignal(initData.user)?.id ?? 0;

  // The server only works these out. Nothing is saved.
  const { data: bulk } = trpc.chat.getBulkChatDebts.useQuery({ chatId });
  const { data: simplified } =
    trpc.chat.getSimplifiedDebtsMultiCurrency.useQuery({ chatId });
  const debts = bulk?.debts;

  const foreign = useMemo(
    () => [
      ...new Set(
        (debts ?? [])
          .map(({ currency }) => currency)
          .filter((code) => code !== baseCurrency)
      ),
    ],
    [debts, baseCurrency]
  );
  const { data: rates } = trpc.currency.getMultipleRates.useQuery(
    { baseCurrency: baseCurrency ?? "", targetCurrencies: foreign },
    { enabled: !!baseCurrency && foreign.length > 0 }
  );

  // Paying one person in two currencies counts once, as in the lists.
  const payments = useMemo(
    () =>
      debts &&
      simplified && {
        all: new Set(
          debts.map(({ debtorId, creditorId }) => `${debtorId}-${creditorId}`)
        ).size,
        simplified: simplified.simplifiedDebts.length,
      },
    [debts, simplified]
  );

  // Your own amount, when there is one to show: in one currency, one way.
  const amounts = useMemo(() => {
    const [currency] = foreign;
    const rate = currency && rates?.rates[currency]?.rate;
    if (!currency || !rate || foreign.length > 1) return;
    const mine = (debts ?? []).filter((debt) => debt.currency === currency);
    const sum = (key: "debtorId" | "creditorId") =>
      mine
        .filter((debt) => debt[key] === userId)
        .reduce((total, { amount }) => total.plus(amount), new Decimal(0));
    const owe = sum("debtorId");
    const owed = sum("creditorId");
    if (owe.isZero() === owed.isZero()) return;
    const from = owe.plus(owed);
    return {
      currency,
      from: from.toNumber(),
      to: from.div(rate).toNumber(),
    };
  }, [debts, foreign, rates, userId]);

  return { isReady: !!payments, payments, foreign, amounts };
};
