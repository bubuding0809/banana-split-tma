import type { RouterOutputs } from "@dko/trpc";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { trpc } from "@/utils/trpc";
import BalanceAmount from "./BalanceAmount";
import { BalanceRow } from "./ChatPageParts";

export interface CurrencyBalance {
  currency: string;
  amount: number;
}

export type CurrencyMap = Map<
  string,
  { code: string; name: string; flagEmoji: string }
>;

export type MemberWithBalances = NonNullable<
  RouterOutputs["chat"]["getChat"]
>["members"][0] & { balances: CurrencyBalance[] };

interface BalanceEntryProps {
  balance: CurrencyBalance;
  baseCurrency: string;
  currencyMap: CurrencyMap;
}

const BalanceEntry = ({
  balance: { amount, currency },
  baseCurrency,
  currencyMap,
}: BalanceEntryProps) => {
  const { data: rateData, status } = trpc.currency.getCurrentRate.useQuery(
    { baseCurrency, targetCurrency: currency },
    { enabled: currency !== baseCurrency }
  );
  return (
    <BalanceAmount
      amount={amount}
      currency={currency}
      baseCurrency={baseCurrency}
      flag={currencyMap.get(currency)?.flagEmoji ?? "🌍"}
      converted={rateData && amount / rateData.rate}
      converting={status === "pending"}
    />
  );
};

interface ChatBalanceCellProps {
  chatId: number;
  member: MemberWithBalances;
  balanceType: "debtor" | "creditor";
  baseCurrency: string;
  currencyMap: CurrencyMap;
  settled: boolean;
  onClick: () => void;
}

const ChatBalanceCell = ({
  chatId,
  member,
  balanceType,
  baseCurrency,
  currencyMap,
  settled,
  onClick,
}: ChatBalanceCellProps) => {
  const { data: memberInfo } = trpc.telegram.getChatMember.useQuery({
    chatId,
    userId: member.id,
  });
  // Telegram does not always know the member. The saved name always exists.
  const name = memberInfo?.user.first_name ?? member.firstName;

  return (
    <BalanceRow
      avatar={<MemberAvatar userId={member.id} />}
      label={balanceType === "debtor" ? `${name} owes you` : `You owe ${name}`}
      settled={settled && `All square with ${name}`}
      onClick={onClick}
    >
      <span className="grid gap-0.5">
        {member.balances.map((balance) => (
          <BalanceEntry
            key={balance.currency}
            balance={balance}
            baseCurrency={baseCurrency}
            currencyMap={currencyMap}
          />
        ))}
      </span>
    </BalanceRow>
  );
};

export default ChatBalanceCell;
