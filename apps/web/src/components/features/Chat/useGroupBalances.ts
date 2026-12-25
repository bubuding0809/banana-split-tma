import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useMemo } from "react";
import { sumDecimals } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import type { CurrencyBalance } from "./ChatBalanceCell";

/**
 * Who the user owes and who owes them in a group, and what that is in the
 * group's base currency. The summary and the list both read it, so their
 * numbers always match.
 */
export const useGroupBalances = (
  chatId: number,
  baseCurrency: string,
  isSimplified: boolean
) => {
  // * Hooks =======================================================================================
  const userId = useSignal(initData.user)?.id ?? 0;

  // * Queries =====================================================================================
  const { data: debtors, status: getDebtorStatus } =
    trpc.chat.getDebtorsMultiCurrency.useQuery({
      userId,
      chatId,
    });
  const { data: creditors, status: getCreditorStatus } =
    trpc.chat.getCreditorsMultiCurrency.useQuery({
      userId,
      chatId,
    });

  // Simplified debts query - only fetch when simplified mode is enabled
  const { data: simplifiedDebtsData, status: simplifiedDebtsStatus } =
    trpc.chat.getSimplifiedDebtsMultiCurrency.useQuery(
      {
        chatId,
      },
      {
        enabled: isSimplified,
      }
    );

  // * Data Transformation =========================================================================
  // Transform simplified debts into debtors/creditors format
  const transformedData = useMemo(() => {
    if (!isSimplified || !simplifiedDebtsData) {
      return { debtors: debtors || [], creditors: creditors || [] };
    }

    const { simplifiedDebts, chatMembers } = simplifiedDebtsData;
    const memberMap = new Map(chatMembers.map((member) => [member.id, member]));

    const transformedDebtors: Array<NonNullable<typeof debtors>[0]> = [];
    const transformedCreditors: Array<NonNullable<typeof creditors>[0]> = [];

    // Process each simplified debt transaction
    for (const debt of simplifiedDebts) {
      if (debt.toUserId === userId) {
        // Current user will receive money (debtor owes current user)
        const debtorMember = memberMap.get(debt.fromUserId);
        if (debtorMember) {
          transformedDebtors.push({
            ...debtorMember,
            firstName: debtorMember.firstName || "Unknown",
            balances: debt.balances, // Array of currency balances
            createdAt: new Date(),
            updatedAt: new Date(),
            phoneNumber: null,
            phoneNumberRequested: false,
          });
        }
      } else if (debt.fromUserId === userId) {
        // Current user owes money (current user is debtor)
        const creditorMember = memberMap.get(debt.toUserId);
        if (creditorMember) {
          transformedCreditors.push({
            ...creditorMember,
            firstName: creditorMember.firstName || "Unknown",
            balances: debt.balances.map((balance) => ({
              ...balance,
              amount: -balance.amount, // Negative balance = money current user owes
            })),
            createdAt: new Date(),
            updatedAt: new Date(),
            phoneNumber: null,
            phoneNumberRequested: false,
          });
        }
      }
    }

    return {
      debtors: transformedDebtors,
      creditors: transformedCreditors,
    };
  }, [isSimplified, simplifiedDebtsData, debtors, creditors, userId]);

  // * Conditional Data Sources ====================================================================
  const displayDebtors = isSimplified ? transformedData.debtors : debtors || [];
  const displayCreditors = isSimplified
    ? transformedData.creditors
    : creditors || [];
  const displayDebtorStatus = isSimplified
    ? simplifiedDebtsStatus
    : getDebtorStatus;
  const displayCreditorStatus = isSimplified
    ? simplifiedDebtsStatus
    : getCreditorStatus;

  // * Conversion ==================================================================================
  const balances = [...displayDebtors, ...displayCreditors].flatMap(
    (member) => member.balances
  );
  const targetCurrencies = [
    ...new Set(balances.map(({ currency }) => currency)),
  ]
    .filter((currency) => currency !== baseCurrency)
    .sort();
  const { data: ratesData, status: ratesStatus } =
    trpc.currency.getMultipleRates.useQuery(
      { baseCurrency, targetCurrencies },
      { enabled: targetCurrencies.length > 0 }
    );
  const converted = targetCurrencies.length > 0;

  /** The sum in the base currency. Undefined when a rate is missing. */
  const toBase = (amounts: CurrencyBalance[]): number | undefined => {
    const values = amounts.map(({ amount, currency }) => {
      if (currency === baseCurrency) return amount;
      const rate = ratesData?.rates[currency]?.rate;
      return rate ? amount / rate : undefined;
    });
    return values.every((value) => value !== undefined)
      ? sumDecimals(values).toNumber()
      : undefined;
  };

  const nets = balances.map((balance) => toBase([balance]));
  const known = nets.filter((net) => net !== undefined);
  const statuses = [displayDebtorStatus, displayCreditorStatus];
  const ratesPending = converted && ratesStatus === "pending";
  const failed = statuses.includes("error");

  return {
    debtors: displayDebtors,
    creditors: displayCreditors,
    pending: statuses.includes("pending"),
    failed,
    ratesPending,
    toBase,
    summary: {
      nets: known,
      isLoading: !failed && (statuses.includes("pending") || ratesPending),
      converted,
      unavailable: failed || (!ratesPending && known.length < nets.length),
    },
  };
};
