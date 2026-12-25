import type { RouterOutputs } from "@dko/trpc";
import { CellCaption } from "@repo/ui/components/cell";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { balanceTone } from "./BalanceAmount";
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

interface ChatBalanceCellProps {
  chatId: number;
  member: MemberWithBalances;
  balanceType: "debtor" | "creditor";
  baseCurrency: string;
  /** All of it in the base currency. */
  converted?: number;
  converting: boolean;
  onClick: () => void;
}

const ChatBalanceCell = ({
  chatId,
  member,
  balanceType,
  baseCurrency,
  converted,
  converting,
  onClick,
}: ChatBalanceCellProps) => {
  const { data: memberInfo } = trpc.telegram.getChatMember.useQuery({
    chatId,
    userId: member.id,
  });
  // Telegram does not always know the member. The saved name always exists.
  const name = memberInfo?.user.first_name ?? member.firstName;

  const isForeign = member.balances.some(
    ({ currency }) => currency !== baseCurrency
  );

  return (
    <BalanceRow
      avatar={<MemberAvatar userId={member.id} />}
      name={name}
      direction={balanceType === "debtor" ? "owed" : "owe"}
      onClick={onClick}
    >
      {member.balances.map(({ currency, amount }) => (
        <span key={currency} className={cn("font-medium", balanceTone(amount))}>
          {formatCurrencyWithCode(amount, currency)}
        </span>
      ))}
      {isForeign &&
        (converting ? (
          <Skeleton className="my-0.5 h-3.5 w-20" />
        ) : (
          converted !== undefined && (
            <CellCaption>
              ≈ {formatCurrencyWithCode(converted, baseCurrency)}
            </CellCaption>
          )
        ))}
    </BalanceRow>
  );
};

export default ChatBalanceCell;
