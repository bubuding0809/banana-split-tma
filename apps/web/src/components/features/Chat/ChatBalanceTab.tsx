import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { preloadBanana } from "@repo/wrapped/Banana";
import { useLastValue } from "@/hooks/useLastValue";
import { trpc } from "@/utils/trpc";
import { useConversionMoment } from "../Moments/useConversionMoment";
import { useSettledRows } from "../Moments/useSettledRows";
import ChatBalanceCell, {
  type CurrencyMap,
  type MemberWithBalances,
} from "./ChatBalanceCell";
import { BalanceSection } from "./ChatPageParts";
import ConvertCurrenciesCell from "./ConvertCurrenciesCell";
import MultiCurrencyBalanceModal from "./MultiCurrencyBalanceModal";

const idOf = ({ id }: MemberWithBalances) => id;
const hasBalance = ({ balances }: MemberWithBalances, code: string) =>
  balances.some(({ currency }) => currency === code);

interface ChatBalanceTabProps {
  chatId: number;
  isSimplified: boolean;
}
const ChatBalanceTab = ({ chatId, isSimplified }: ChatBalanceTabProps) => {
  // * Hooks =======================================================================================
  const tUserData = useSignal(initData.user);
  const [selected, setSelected] = useState<{
    id: number;
    type: "debtor" | "creditor";
  } | null>(null);

  // * Variables ===================================================================================
  const userId = tUserData?.id ?? 0;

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

  const { data: chatData } = trpc.chat.getChat.useQuery({ chatId });
  const { data: supportedCurrencies } =
    trpc.currency.getSupportedCurrencies.useQuery({});

  const baseCurrency = chatData?.baseCurrency ?? "SGD";
  const currencyMap = useMemo<CurrencyMap>(
    () => new Map((supportedCurrencies ?? []).map((c) => [c.code, c])),
    [supportedCurrencies]
  );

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
  const {
    shown: { debtors: displayDebtors, creditors: displayCreditors },
    step,
    hold,
    release,
    play,
  } = useConversionMoment(transformedData);
  const displayDebtorStatus = isSimplified
    ? simplifiedDebtsStatus
    : getDebtorStatus;
  const displayCreditorStatus = isSimplified
    ? simplifiedDebtsStatus
    : getCreditorStatus;

  // Settling removes the person from the list. That closes the drawer, which
  // keeps showing them until it is gone.
  const found =
    selected &&
    (selected.type === "debtor" ? displayDebtors : displayCreditors).find(
      (member) => member.id === selected.id
    );
  const shown = useLastValue(found);

  const rows = {
    debtor: useSettledRows<MemberWithBalances>(displayDebtors, idOf),
    creditor: useSettledRows<MemberWithBalances>(displayCreditors, idOf),
  };

  const isOpen = !!found;
  useEffect(() => {
    if (isOpen) preloadBanana("dancing");
  }, [isOpen]);

  const sectionRef = useRef<HTMLElement>(null);
  // Whose amounts change. The others keep still when the new ones are there.
  const [converted, setConverted] = useState<number[]>([]);
  const row = (type: "debtor" | "creditor") => (member: MemberWithBalances) => (
    <ChatBalanceCell
      key={member.id}
      chatId={chatId}
      member={member}
      balanceType={type}
      baseCurrency={baseCurrency}
      currencyMap={currencyMap}
      conversion={converted.includes(member.id) ? step : undefined}
      settled={rows[type].isSettled(member)}
      onClick={() => setSelected({ id: member.id, type })}
    />
  );

  return (
    <section ref={sectionRef} className="pb-24">
      <ConvertCurrenciesCell
        chatId={chatId}
        onStart={hold}
        onFailed={release}
        onConverted={(conversion, refreshed) => {
          const affected = [...displayDebtors, ...displayCreditors].filter(
            (member) => hasBalance(member, conversion.from)
          );
          setConverted(affected.map(idOf));
          // Two amounts that become one are the ones to see.
          const best =
            affected.find((member) => hasBalance(member, conversion.to)) ??
            affected[0];
          if (best)
            sectionRef.current
              ?.querySelector(`[data-balance="${best.id}-${conversion.from}"]`)
              ?.scrollIntoView?.({ block: "center", behavior: "smooth" });
          void play(conversion, refreshed);
        }}
      />
      <BalanceSection
        title="🚨 Debts"
        empty="🔥 You are all settled"
        loading={displayCreditorStatus === "pending"}
      >
        {rows.creditor.shown.map(row("creditor"))}
      </BalanceSection>
      <BalanceSection
        title="🤑 Collectables"
        empty="💁 No one owes you"
        loading={displayDebtorStatus === "pending"}
      >
        {rows.debtor.shown.map(row("debtor"))}
      </BalanceSection>

      {shown && (
        <MultiCurrencyBalanceModal
          key={shown.id}
          chatId={chatId}
          modalOpen={isOpen}
          onOpenChange={(open) => !open && setSelected(null)}
          onSettled={(refreshed) => {
            if (selected) rows[selected.type].settle(shown, refreshed);
            setSelected(null);
          }}
          member={shown}
          baseCurrency={baseCurrency}
          currencyMap={currencyMap}
        />
      )}
    </section>
  );
};

export default ChatBalanceTab;
