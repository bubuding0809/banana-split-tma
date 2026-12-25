import { type ReactNode, useMemo, useState } from "react";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useLastValue } from "@/hooks/useLastValue";
import { trpc } from "@/utils/trpc";
import ChatBalanceCell, {
  type CurrencyMap,
  type MemberWithBalances,
} from "./ChatBalanceCell";
import { BalanceSections } from "./ChatPageParts";
import ConvertCurrenciesCell from "./ConvertCurrenciesCell";
import MultiCurrencyBalanceModal from "./MultiCurrencyBalanceModal";
import { useGroupBalances } from "./useGroupBalances";

interface ChatBalanceTabProps {
  chatId: number;
  baseCurrency: string;
  isSimplified: boolean;
  /** Rows under the balances, for how the group settles. */
  options: ReactNode;
}

const ChatBalanceTab = ({
  chatId,
  baseCurrency,
  isSimplified,
  options,
}: ChatBalanceTabProps) => {
  // * Hooks =======================================================================================
  const [selected, setSelected] = useState<{
    id: number;
    type: "debtor" | "creditor";
  } | null>(null);
  const { debtors, creditors, pending, failed, ratesPending, toBase } =
    useGroupBalances(chatId, baseCurrency, isSimplified);

  // * Queries =====================================================================================
  const { data: supportedCurrencies } =
    trpc.currency.getSupportedCurrencies.useQuery({});
  const currencyMap = useMemo<CurrencyMap>(
    () => new Map((supportedCurrencies ?? []).map((c) => [c.code, c])),
    [supportedCurrencies]
  );

  // Settling removes the person from the list. That closes the drawer, which
  // keeps showing them until it is gone.
  const found =
    selected &&
    (selected.type === "debtor" ? debtors : creditors).find(
      (member) => member.id === selected.id
    );
  const shown = useLastValue(found);

  const row = (type: "debtor" | "creditor") => (member: MemberWithBalances) => (
    <ChatBalanceCell
      key={member.id}
      chatId={chatId}
      member={member}
      balanceType={type}
      baseCurrency={baseCurrency}
      converted={toBase(member.balances)}
      converting={ratesPending}
      onClick={() => setSelected({ id: member.id, type })}
    />
  );

  return (
    <section className="pb-24 pt-2">
      <BalanceSections
        loading={pending}
        failed={failed}
        owe={creditors.map(row("creditor"))}
        owed={debtors.map(row("debtor"))}
      />
      <Section>
        <SectionContent>
          <ConvertCurrenciesCell chatId={chatId} />
          {options}
        </SectionContent>
      </Section>

      {shown && (
        <MultiCurrencyBalanceModal
          key={shown.id}
          chatId={chatId}
          modalOpen={!!found}
          onOpenChange={(open) => !open && setSelected(null)}
          member={shown}
          baseCurrency={baseCurrency}
          currencyMap={currencyMap}
        />
      )}
    </section>
  );
};

export default ChatBalanceTab;
