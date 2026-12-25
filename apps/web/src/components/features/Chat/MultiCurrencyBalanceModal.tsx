import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { useMemo, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useSnackbar } from "@repo/ui/components/snackbar";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import MemberAvatar from "@/components/ui/MemberAvatar";
import { useLastValue } from "@/hooks/useLastValue";
import { formatCurrencyWithCode } from "@/utils/financial";
import { trpc } from "@/utils/trpc";
import { useMoment } from "../Moments/useMoment";
import BalanceAmount from "./BalanceAmount";
import type { CurrencyMap, MemberWithBalances } from "./ChatBalanceCell";
import CopyPhoneButton from "./CopyPhoneButton";
import PayNowQR from "./PayNowQR";
import SettleDebtDrawer from "./SettleDebtDrawer";

interface MultiCurrencyBalanceModalProps {
  chatId: number;
  modalOpen: boolean;
  onOpenChange: (open: boolean) => void;
  member: MemberWithBalances;
  baseCurrency: string;
  currencyMap: CurrencyMap;
}

/** Everything one person and you owe each other in this group. */
const MultiCurrencyBalanceModal = ({
  chatId,
  modalOpen,
  onOpenChange,
  member,
  baseCurrency,
  currencyMap,
}: MultiCurrencyBalanceModalProps) => {
  const [openedCurrency, setOpenedCurrency] = useState<string | null>(null);
  const { show } = useSnackbar();
  const showMoment = useMoment("square", modalOpen);
  const trpcUtils = trpc.useUtils();
  const tUserData = useSignal(initData.user);
  const userId = tUserData?.id ?? 0;

  const { data: dChatData } = trpc.chat.getChat.useQuery({ chatId });
  const { data: memberData } = trpc.user.getUser.useQuery({
    userId: member.id,
  });

  // Every balance of one person has the same direction.
  const isDebtor = (member.balances[0]?.amount ?? 0) > 0;
  const phoneNumber = isDebtor ? undefined : memberData?.phoneNumber;

  const openedBalance = member.balances.find(
    ({ currency }) => currency === openedCurrency
  );
  const shownBalance = useLastValue(openedBalance);

  // Extract unique currencies that differ from base currency for conversion
  const uniqueForeignCurrencies = useMemo(() => {
    if (!member.balances || !baseCurrency) return [];
    const currencies = new Set(
      member.balances.map((balance) => balance.currency)
    );
    // Only currencies that differ from base currency need conversion
    return Array.from(currencies).filter(
      (currency) => currency !== baseCurrency
    );
  }, [member.balances, baseCurrency]);

  // Query conversion rates for all foreign currencies using bulk endpoint
  const { data: multipleRatesData, status: multipleRatesStatus } =
    trpc.currency.getMultipleRates.useQuery(
      {
        baseCurrency: baseCurrency ?? "SGD",
        targetCurrencies: uniqueForeignCurrencies,
      },
      {
        enabled:
          modalOpen && !!baseCurrency && uniqueForeignCurrencies.length > 0,
      }
    );

  // Calculate total balance converted to base currency
  const convertedTotal = useMemo(() => {
    if (!member.balances || !baseCurrency) return 0;

    // Check if conversion rates are loaded (for foreign currencies)
    if (
      uniqueForeignCurrencies.length > 0 &&
      multipleRatesStatus !== "success"
    ) {
      return null; // Return null to indicate loading state
    }

    // Use the rates from the bulk query
    const rateMap = multipleRatesData?.rates || {};

    return member.balances.reduce((acc, balance) => {
      const amount = balance.amount;
      const currency = balance.currency;

      // Convert to base currency if needed
      if (currency === baseCurrency) {
        return acc + amount;
      } else {
        const rateInfo = rateMap[currency];
        if (!rateInfo) return acc; // Skip if rate not available
        return acc + amount / rateInfo.rate; // Convert to base currency
      }
    }, 0);
  }, [
    member.balances,
    baseCurrency,
    uniqueForeignCurrencies.length,
    multipleRatesStatus,
    multipleRatesData?.rates,
  ]);

  // Settlement mutation
  const settleAllDebtsMutation = trpc.settlement.settleAllDebts.useMutation({
    onSuccess: () => {
      trpcUtils.chat.getDebtorsMultiCurrency.invalidate({ chatId, userId });
      trpcUtils.chat.getCreditorsMultiCurrency.invalidate({ chatId, userId });
      trpcUtils.chat.getSimplifiedDebtsMultiCurrency.invalidate({ chatId });
      trpcUtils.currency.getCurrentRate.invalidate();
      trpcUtils.currency.getMultipleRates.invalidate();
      hapticFeedback.notificationOccurred.ifAvailable("success");
      showMoment({
        name: "square",
        note: [
          `You and ${member.firstName}`,
          ...member.balances
            .slice(0, 3)
            .map(({ amount, currency }) =>
              formatCurrencyWithCode(Math.abs(amount), currency)
            ),
        ],
      });
      onOpenChange(false);
    },
    onError: (error) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      show({ title: `Failed to settle debts: ${error.message}` });
    },
  });

  const handleSettleAllDebts = () => {
    if (!tUserData?.firstName) {
      show({ title: "Unable to settle debts. User data not available." });
      return;
    }
    settleAllDebtsMutation.mutate({
      chatId,
      senderId: isDebtor ? member.id : userId,
      receiverId: isDebtor ? userId : member.id,
      balances: member.balances,
      sendNotification: true,
      creditorName: isDebtor ? tUserData.firstName : member.firstName,
      creditorUsername: isDebtor
        ? tUserData.username || undefined
        : member.username || undefined,
      debtorName: isDebtor ? member.firstName : tUserData.firstName,
      threadId: dChatData?.threadId,
    });
  };

  return (
    <TelegramDrawer
      open={modalOpen}
      onOpenChange={onOpenChange}
      title="Settle debts?"
    >
      <DrawerBody>
        <Section>
          <SectionContent>
            <Cell>
              <CellMedia variant="avatar">
                <MemberAvatar userId={member.id} />
              </CellMedia>
              <CellContent>
                <CellLabel className="text-muted-foreground">
                  {isDebtor ? `${member.firstName} owes` : "You owe"}
                </CellLabel>
                <CellTitle>
                  {isDebtor
                    ? "You"
                    : [member.firstName, member.lastName]
                        .filter(Boolean)
                        .join(" ")}
                </CellTitle>
              </CellContent>
              <CellAside>
                {convertedTotal === null ? (
                  <Skeleton className="w-20" />
                ) : (
                  <span className="font-semibold">
                    {formatCurrencyWithCode(convertedTotal, baseCurrency)}
                  </span>
                )}
                <span className="text-caption text-muted-foreground">
                  Total
                </span>
              </CellAside>
            </Cell>
          </SectionContent>
        </Section>

        <Section>
          <SectionHeader>Breakdown</SectionHeader>
          <SectionContent>
            {member.balances.map(({ currency, amount }) => {
              const info = currencyMap.get(currency);
              const rate = multipleRatesData?.rates[currency]?.rate;
              return (
                <Cell
                  key={currency}
                  render={
                    <button
                      type="button"
                      onClick={() => {
                        hapticFeedback.impactOccurred.ifAvailable("light");
                        setOpenedCurrency(currency);
                      }}
                    />
                  }
                >
                  <CellMedia variant="emoji">
                    {info?.flagEmoji ?? "🌍"}
                  </CellMedia>
                  <CellContent>
                    <CellLabel className="text-muted-foreground">
                      {info?.name ?? currency}
                    </CellLabel>
                    <BalanceAmount
                      amount={amount}
                      currency={currency}
                      baseCurrency={baseCurrency}
                      converted={rate && amount / rate}
                      converting={multipleRatesStatus === "pending"}
                    />
                  </CellContent>
                  <CellChevron />
                </Cell>
              );
            })}
          </SectionContent>
        </Section>

        {phoneNumber && baseCurrency === "SGD" && convertedTotal !== null && (
          <PayNowQR
            phoneNumber={phoneNumber}
            amount={Math.abs(convertedTotal)}
            merchantName={member.firstName}
          />
        )}

        {shownBalance && (
          <SettleDebtDrawer
            open={!!openedBalance}
            onOpenChange={(open) => !open && setOpenedCurrency(null)}
            chatId={chatId}
            member={member}
            balance={shownBalance}
            hasMore={member.balances.length > 1}
          />
        )}
      </DrawerBody>
      <DrawerFooter>
        <Button
          loading={settleAllDebtsMutation.isPending}
          onClick={handleSettleAllDebts}
        >
          Settle All ✅
        </Button>
        {phoneNumber && <CopyPhoneButton phoneNumber={phoneNumber} />}
      </DrawerFooter>
    </TelegramDrawer>
  );
};

export default MultiCurrencyBalanceModal;
