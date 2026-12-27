import type { RouterOutputs } from "@dko/trpc";
import type { CSSProperties } from "react";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import type { ConversionStep } from "../Moments/useConversionMoment";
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

/** How one amount moves when a currency goes into another. */
const entryMoment = (
  balances: CurrencyBalance[],
  index: number,
  conversion?: ConversionStep
) => {
  if (!conversion) return {};
  const { from, to, phase } = conversion;
  const { currency } = balances[index]!;
  if (phase === "land")
    return { className: cn(currency === to && "animate-absorbed origin-left") };
  if (currency !== from) return {};
  const target = balances.findIndex((other) => other.currency === to);
  return {
    // Into the amount it joins, or it turns over when there is none yet.
    className:
      target < 0 ? "animate-turn-over" : "animate-absorb grid origin-left",
    style: { "--rows": target - index } as CSSProperties,
  };
};

interface ChatBalanceCellProps {
  chatId: number;
  member: MemberWithBalances;
  balanceType: "debtor" | "creditor";
  baseCurrency: string;
  currencyMap: CurrencyMap;
  settled: boolean;
  /** While one of these currencies is converted into another. */
  conversion?: ConversionStep;
  onClick: () => void;
}

const ChatBalanceCell = ({
  chatId,
  member,
  balanceType,
  baseCurrency,
  currencyMap,
  settled,
  conversion,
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
        {member.balances.map((balance, index) => (
          <span
            key={balance.currency}
            data-balance={`${member.id}-${balance.currency}`}
            {...entryMoment(member.balances, index, conversion)}
          >
            <BalanceEntry
              balance={balance}
              baseCurrency={baseCurrency}
              currencyMap={currencyMap}
            />
          </span>
        ))}
      </span>
    </BalanceRow>
  );
};

export default ChatBalanceCell;
