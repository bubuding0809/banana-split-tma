import type { RouterOutputs } from "@dko/trpc";
import type { CSSProperties } from "react";
import { CellCaption } from "@repo/ui/components/cell";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import type { ConversionStep } from "../Moments/useConversionMoment";
import type { RowChange } from "../Moments/useSimplifyMoment";
import BalanceAmount from "./BalanceAmount";
import { BalanceRow } from "./ChatPageParts";

export interface CurrencyBalance {
  currency: string;
  amount: number;
  /** Why it is with this person, when they never paid for each other. */
  why?: string;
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
  balance: { amount, currency, why },
  baseCurrency,
  currencyMap,
}: BalanceEntryProps) => {
  const { data: rateData, status } = trpc.currency.getCurrentRate.useQuery(
    { baseCurrency, targetCurrency: currency },
    { enabled: currency !== baseCurrency }
  );
  return (
    <>
      <BalanceAmount
        amount={amount}
        currency={currency}
        baseCurrency={baseCurrency}
        flag={currencyMap.get(currency)?.flagEmoji ?? "🌍"}
        converted={rateData && amount / rateData.rate}
        converting={status === "pending"}
      />
      {why && <CellCaption className="block">{why}</CellCaption>}
    </>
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

/** How a row moves when debts are simplified, or no longer. */
const rowMoment = (
  change: RowChange | undefined,
  landed: ChatBalanceCellProps["landed"]
) => {
  if (!change) return {};
  if (!landed)
    return change.kind === "gone"
      ? {
          className: change.stays ? "animate-merge-stay" : "animate-merge",
          style: { "--rows": change.rows } as CSSProperties,
        }
      : { className: "relative z-1 bg-card" };
  if (change.kind === "gone") return {};
  if (landed === "split")
    return change.kind === "new" && !change.inPlace
      ? {
          className: "animate-split",
          style: {
            // Far ones would only fly over the others.
            "--rows": Math.max(-2, Math.min(change.rows, 2)),
            // Not for long: a group can have many.
            animationDelay: `${Math.min(Math.abs(change.rows) - 1, 5) * 50}ms`,
          } as CSSProperties,
        }
      : { className: "animate-land-calm relative z-1 bg-card" };
  return {
    className:
      change.kind === "new" && !change.inPlace
        ? "animate-appear"
        : "animate-land-calm",
  };
};

interface ChatBalanceCellProps {
  chatId: number;
  member: MemberWithBalances;
  balanceType: "debtor" | "creditor";
  baseCurrency: string;
  currencyMap: CurrencyMap;
  settled: boolean;
  /** Settled here, because it is in another group now. */
  moved: boolean;
  /** While one of these currencies is converted into another. */
  conversion?: ConversionStep;
  /** While debts are simplified, or no longer: what that does to this row. */
  change?: RowChange;
  /** The new debts are there: fewer that merged, or more that split. */
  landed?: "merged" | "split";
  onClick: () => void;
}

const ChatBalanceCell = ({
  chatId,
  member,
  balanceType,
  baseCurrency,
  currencyMap,
  settled,
  moved,
  conversion,
  change,
  landed,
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
      settled={
        settled &&
        (moved ? "Moved to another group" : `All square with ${name}`)
      }
      moved={moved}
      onClick={onClick}
      moment={rowMoment(change, landed)}
    >
      <span className="grid gap-0.5">
        {member.balances.map((balance, index) => (
          <span
            key={balance.currency}
            data-balance={`${member.id}-${balance.currency}`}
            {...entryMoment(member.balances, index, conversion)}
            {...(landed &&
              change?.kind === "changed" &&
              change.currencies.includes(balance.currency) && {
                className: "animate-absorbed origin-left",
              })}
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
