import { initData, useSignal } from "@telegram-apps/sdk-react";
import { ActionSlide, actionTexts, type Wrapped } from "@repo/wrapped";
import { trpc } from "@/utils/trpc";
import UserBalancesTab from "../Chat/UserBalancesTab";

/** The balances of the personal page as they are now, not of the year. */
const SquareSlide = ({ data }: { data: Wrapped }) => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const { data: me } = trpc.user.getUser.useQuery(
    { userId },
    { enabled: userId > 0 }
  );
  // Same input as in the tab, so this is not a second request.
  const { data: balances, isError } =
    trpc.expenseShare.getMyCounterpartyBalances.useQuery(
      { baseCurrency: me?.baseCurrency },
      { enabled: !!me }
    );
  const isSquare = !isError && balances?.counterparties.length === 0;
  const texts = actionTexts(data);

  return (
    <ActionSlide {...(isSquare ? texts.isSquare : texts.square)}>
      {me && (
        // Only hidden, so the drawer of the last debt can still slide away.
        <div
          hidden={isSquare}
          className="bg-background text-foreground no-scrollbar -mx-3 mt-5 min-h-0 overflow-y-auto rounded-3xl pt-4"
        >
          <UserBalancesTab
            initialBaseCurrency={me.baseCurrency}
            className="pb-1"
          />
        </div>
      )}
    </ActionSlide>
  );
};

export default SquareSlide;
