import { useEffect, useMemo, useRef, useState } from "react";
import { Section, SectionContent } from "@repo/ui/components/section";
import { preloadBanana } from "@repo/wrapped/Banana";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useLastValue } from "@/hooks/useLastValue";
import { trpc } from "@/utils/trpc";
import { useSettledRows } from "../Moments/useSettledRows";
import BalanceAmount from "./BalanceAmount";
import BalanceSplitBar from "./BalanceSplitBar";
import type { CurrencyMap } from "./ChatBalanceCell";
import { BalanceRow, BalanceSection } from "./ChatPageParts";
import CombineDebts from "./CombineDebts";
import { CounterpartyBalanceSheet } from "./CounterpartyBalanceSheet";

interface Props {
  initialBaseCurrency: string;
  /**
   * When set (via the cross-group DM deep link), auto-opens the
   * CounterpartyBalanceSheet for this user once the counterparty list
   * has loaded. Consumed once per session so a back-navigation doesn't
   * re-open the sheet.
   */
  autoOpenCounterpartyId?: string;
  className?: string;
}

export default function UserBalancesTab({
  initialBaseCurrency,
  autoOpenCounterpartyId,
  className = "pb-24",
}: Props) {
  const [openUserId, setOpenUserId] = useState<number | null>(null);
  const autoOpenConsumed = useRef(false);

  const q = trpc.expenseShare.getMyCounterpartyBalances.useQuery({
    baseCurrency: initialBaseCurrency,
  });
  const utils = trpc.useUtils();
  const refresh = () => {
    void utils.debtTransfer.getCombinePlan.invalidate();
    void utils.debtTransfer.getCombined.invalidate();
    return q.refetch();
  };
  const { data: supportedCurrencies } =
    trpc.currency.getSupportedCurrencies.useQuery({});

  const currencyMap = useMemo<CurrencyMap>(
    () => new Map((supportedCurrencies ?? []).map((c) => [c.code, c])),
    [supportedCurrencies]
  );

  const counterparties = q.data?.counterparties ?? [];

  // Auto-open sheet from cross-group DM deep link.
  useEffect(() => {
    if (autoOpenConsumed.current) return;
    if (!autoOpenCounterpartyId) return;
    if (!q.data) return; // wait for list to load before deciding
    const target = Number(autoOpenCounterpartyId);
    if (!Number.isFinite(target)) {
      autoOpenConsumed.current = true;
      return;
    }
    const hit = counterparties.find((c) => c.userId === target);
    if (hit) setOpenUserId(target);
    autoOpenConsumed.current = true;
  }, [autoOpenCounterpartyId, counterparties, q.data]);
  // totalBaseNet < 0 → user owes them → "Debts" section
  // totalBaseNet > 0 → they owe user → "Collectables" section
  const debts = useSettledRows(
    counterparties.filter((c) => c.totalBaseNet < 0),
    (c) => c.userId
  );
  const collectables = useSettledRows(
    counterparties.filter((c) => c.totalBaseNet > 0),
    (c) => c.userId
  );

  const open =
    openUserId !== null
      ? (counterparties.find((c) => c.userId === openUserId) ?? null)
      : null;

  // Settling removes the person from the list. That closes the drawer, which
  // keeps showing them until it is gone.
  const shown = useLastValue(open);

  const isOpen = open !== null;
  useEffect(() => {
    if (isOpen) preloadBanana("dancing");
  }, [isOpen]);

  const renderRow = (c: (typeof counterparties)[number]) => {
    const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ");
    // Net total only — bucket breakdown lives in the drill-in sheet.
    // Mixed-direction buckets within one counterparty would be misleading
    // here (e.g. user is net-owed by X but owes X in one specific chat).
    return (
      <BalanceRow
        key={c.userId}
        avatar={<MemberAvatar userId={c.userId} />}
        label={
          c.totalBaseNet < 0 ? `You owe ${fullName}` : `${fullName} owes you`
        }
        settled={
          (debts.isSettled(c) || collectables.isSettled(c)) &&
          `All square with ${fullName}`
        }
        onClick={() => setOpenUserId(c.userId)}
      >
        <BalanceAmount
          amount={c.totalBaseNet}
          currency={initialBaseCurrency}
          baseCurrency={initialBaseCurrency}
        />
      </BalanceRow>
    );
  };

  return (
    <section className={className}>
      {q.isError ? (
        <Section>
          <SectionContent>
            <p className="text-callout text-muted-foreground p-4 text-center">
              Failed to load balances. Please try again later.
            </p>
          </SectionContent>
        </Section>
      ) : (
        <>
          <BalanceSplitBar
            nets={counterparties.map((c) => c.totalBaseNet)}
            currency={q.data?.baseCurrency ?? initialBaseCurrency}
            isLoading={q.isLoading}
          />
          <CombineDebts onCombined={refresh} />
          <BalanceSection
            title="🚨 Debts"
            empty="🔥 You are all settled"
            loading={q.isLoading}
          >
            {debts.shown.map(renderRow)}
          </BalanceSection>
          <BalanceSection
            title="🤑 Collectables"
            empty="💁 No one owes you"
            loading={q.isLoading}
          >
            {collectables.shown.map(renderRow)}
          </BalanceSection>
        </>
      )}

      {shown && (
        <CounterpartyBalanceSheet
          key={shown.userId}
          open={isOpen}
          counterparty={shown}
          baseCurrency={q.data?.baseCurrency ?? initialBaseCurrency}
          currencyMap={currencyMap}
          onOpenChange={(o) => !o && setOpenUserId(null)}
          onAfterMutate={refresh}
          onSettled={() => {
            const list = shown.totalBaseNet < 0 ? debts : collectables;
            list.settle(shown, refresh());
            setOpenUserId(null);
          }}
        />
      )}
    </section>
  );
}
