import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useLastValue } from "@/hooks/useLastValue";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { balanceTone } from "./BalanceAmount";
import type { CurrencyMap } from "./ChatBalanceCell";
import { BalanceRow, BalanceSections } from "./ChatPageParts";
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
  className = "pb-24 pt-2",
}: Props) {
  const [openUserId, setOpenUserId] = useState<number | null>(null);
  const autoOpenConsumed = useRef(false);

  const q = trpc.expenseShare.getMyCounterpartyBalances.useQuery({
    baseCurrency: initialBaseCurrency,
  });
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
  // totalBaseNet < 0 → user owes them → "You owe" section
  // totalBaseNet > 0 → they owe user → "Owed to you" section
  const debts = counterparties.filter((c) => c.totalBaseNet < 0);
  const collectables = counterparties.filter((c) => c.totalBaseNet > 0);

  const open =
    openUserId !== null
      ? (counterparties.find((c) => c.userId === openUserId) ?? null)
      : null;

  // Settling removes the person from the list. That closes the drawer, which
  // keeps showing them until it is gone.
  const shown = useLastValue(open);

  const renderRow = (c: (typeof counterparties)[number]) => {
    const fullName = [c.firstName, c.lastName].filter(Boolean).join(" ");
    const chats = new Map(c.groups.map((g) => [g.chatId, g.chatTitle]));
    // Net total only — bucket breakdown lives in the drill-in sheet.
    // Mixed-direction buckets within one counterparty would be misleading
    // here (e.g. user is net-owed by X but owes X in one specific chat).
    return (
      <BalanceRow
        key={c.userId}
        avatar={<MemberAvatar userId={c.userId} />}
        name={fullName}
        note={
          chats.size > 1 ? `${chats.size} groups` : [...chats.values()].at(0)
        }
        direction={c.totalBaseNet < 0 ? "owe" : "owed"}
        onClick={() => setOpenUserId(c.userId)}
      >
        <span className={cn("font-medium", balanceTone(c.totalBaseNet))}>
          {formatCurrencyWithCode(c.totalBaseNet, initialBaseCurrency)}
        </span>
      </BalanceRow>
    );
  };

  return (
    <section className={className}>
      <BalanceSections
        loading={q.isLoading}
        failed={q.isError}
        owe={debts.map(renderRow)}
        owed={collectables.map(renderRow)}
      />

      {shown && (
        <CounterpartyBalanceSheet
          key={shown.userId}
          open={open !== null}
          counterparty={shown}
          baseCurrency={q.data?.baseCurrency ?? initialBaseCurrency}
          currencyMap={currencyMap}
          onOpenChange={(o) => !o && setOpenUserId(null)}
          onAfterMutate={() => q.refetch()}
        />
      )}
    </section>
  );
}
