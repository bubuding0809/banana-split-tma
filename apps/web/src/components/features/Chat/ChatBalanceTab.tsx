import { initData, useSignal } from "@telegram-apps/sdk-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { preloadBanana } from "@repo/wrapped/Banana";
import { useLastValue } from "@/hooks/useLastValue";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import { useConversionMoment } from "../Moments/useConversionMoment";
import { compareRows, useSimplifyMoment } from "../Moments/useSimplifyMoment";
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

/** Between these two is somebody who simplifying left out. */
const whyOwing = (name: string) => `You owed ${name}, and ${name} owed them`;
const whyOwed = (name: string) => `They owed ${name}, and ${name} owed you`;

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
  const {
    data: simplifiedDebtsData,
    status: simplifiedDebtsStatus,
    isFetching: isSimplifying,
  } = trpc.chat.getSimplifiedDebtsMultiCurrency.useQuery(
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
    if (!simplifiedDebtsData) {
      return { debtors: debtors || [], creditors: creditors || [] };
    }

    const { simplifiedDebts, chatMembers } = simplifiedDebtsData;
    const memberMap = new Map(chatMembers.map((member) => [member.id, member]));

    const nameOf = (id: number) => memberMap.get(id)?.firstName || "Someone";

    const transformedDebtors: MemberWithBalances[] = [];
    const transformedCreditors: MemberWithBalances[] = [];

    for (const debt of simplifiedDebts) {
      if (debt.toUserId === userId) {
        // Current user will receive money (debtor owes current user)
        const debtorMember = memberMap.get(debt.fromUserId);
        if (debtorMember) {
          transformedDebtors.push({
            ...debtorMember,
            firstName: debtorMember.firstName || "Unknown",
            balances: debt.balances.map(({ viaUserId, ...balance }) => ({
              ...balance,
              why:
                viaUserId === undefined
                  ? undefined
                  : whyOwed(nameOf(viaUserId)),
            })),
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
            balances: debt.balances.map(({ viaUserId, ...balance }) => ({
              ...balance,
              amount: -balance.amount, // Negative balance = money current user owes
              why:
                viaUserId === undefined
                  ? undefined
                  : whyOwing(nameOf(viaUserId)),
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
  }, [simplifiedDebtsData, debtors, creditors, userId]);

  // Turning it on or off shows the old debts until they go into the new ones.
  const all = useMemo(
    () => ({ debtors: debtors ?? [], creditors: creditors ?? [] }),
    [debtors, creditors]
  );
  const [before, after] = isSimplified
    ? [all, transformedData]
    : [transformedData, all];
  const simplifying = useSimplifyMoment(
    isSimplified,
    isSimplified ? !isSimplifying : Boolean(debtors && creditors),
    (["debtors", "creditors"] as const).some((list) =>
      before[list].some(({ id }) => !after[list].some((row) => row.id === id))
    )
  );
  const showsSimplified =
    !simplifying || simplifying === "land" ? isSimplified : !isSimplified;

  // * Conditional Data Sources ====================================================================
  const {
    shown: { debtors: displayDebtors, creditors: displayCreditors },
    step,
    hold,
    release,
    play,
  } = useConversionMoment(showsSimplified ? transformedData : all);
  const displayDebtorStatus = showsSimplified
    ? simplifiedDebtsStatus
    : getDebtorStatus;
  const displayCreditorStatus = showsSimplified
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
  const changes = useMemo(
    () =>
      (simplifying === "merge" || simplifying === "land") && {
        debtor: compareRows(before.debtors, after.debtors),
        creditor: compareRows(before.creditors, after.creditors),
      },
    [simplifying, before, after]
  );
  // Where something happens can be further down than the screen.
  useEffect(() => {
    const starts = simplifying === (isSimplified ? "merge" : "land");
    if (!starts || !changes) return;
    const [id] = [...changes.creditor.keys(), ...changes.debtor.keys()];
    sectionRef.current
      ?.querySelector(`[data-balance^="${id}-"]`)
      ?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [simplifying, changes, isSimplified]);
  const row = (type: "debtor" | "creditor") => (member: MemberWithBalances) => (
    <ChatBalanceCell
      key={member.id}
      chatId={chatId}
      member={member}
      balanceType={type}
      baseCurrency={baseCurrency}
      currencyMap={currencyMap}
      conversion={converted.includes(member.id) ? step : undefined}
      change={changes ? changes[type].get(member.id) : undefined}
      landed={
        simplifying === "land" ? (isSimplified ? "merged" : "split") : undefined
      }
      settled={rows[type].isSettled(member)}
      moved={rows[type].isMoved(member)}
      onClick={() => setSelected({ id: member.id, type })}
    />
  );

  return (
    <section
      ref={sectionRef}
      aria-busy={simplifying === "wait"}
      className={cn(
        "pb-24",
        simplifying === "wait" && "motion-safe:animate-thinking"
      )}
    >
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
          onSettled={(refreshed, moved) => {
            if (selected) rows[selected.type].settle(shown, refreshed, moved);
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
