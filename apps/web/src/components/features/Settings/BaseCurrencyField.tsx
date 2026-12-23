import { useState } from "react";
import { hapticFeedback, popup } from "@telegram-apps/sdk-react";
import {
  getCurrencyName,
  getCurrencySymbol,
} from "@dko/trpc/src/utils/currencyApi";
import {
  Cell,
  CellChevron,
  CellContent,
  CellDescription,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import { trpc } from "@/utils/trpc";

interface BaseCurrencyFieldProps {
  userId: number;
  currentBaseCurrency: string;
}

export default function BaseCurrencyField({
  userId,
  currentBaseCurrency,
}: BaseCurrencyFieldProps) {
  const [open, setOpen] = useState(false);
  const trpcUtils = trpc.useUtils();

  const updateUser = trpc.user.updateUser.useMutation({
    onMutate: ({ baseCurrency }) => {
      if (!baseCurrency) return;
      trpcUtils.user.getUser.setData({ userId }, (prev) =>
        prev ? { ...prev, baseCurrency } : prev
      );
    },
    onSuccess: () => {
      hapticFeedback.notificationOccurred.ifAvailable("success");
      trpcUtils.user.getUser.invalidate({ userId });
    },
    onError: (e) => {
      hapticFeedback.notificationOccurred.ifAvailable("error");
      popup.open.ifAvailable({
        title: "Couldn't update base currency",
        message: e.message,
      });
    },
  });

  const subtitle = `${getCurrencySymbol(currentBaseCurrency)} · ${getCurrencyName(currentBaseCurrency)}`;

  const handleSelect = (code: string) => {
    setOpen(false);
    if (code === currentBaseCurrency) return;
    updateUser.mutate({ userId, baseCurrency: code });
  };

  return (
    <>
      <Section>
        <SectionHeader>Base currency</SectionHeader>
        <SectionContent>
          <Cell render={<button type="button" onClick={() => setOpen(true)} />}>
            <CellContent>
              <CellTitle>{currentBaseCurrency}</CellTitle>
              <CellDescription>{subtitle}</CellDescription>
            </CellContent>
            <CellChevron />
          </Cell>
        </SectionContent>
        <SectionFooter>
          Used to net cross-group balances on the Balances tab.
        </SectionFooter>
      </Section>

      <CurrencyDrawer
        open={open}
        onOpenChange={setOpen}
        selectedCurrency={currentBaseCurrency}
        userId={userId}
        onCurrencySelect={handleSelect}
      />
    </>
  );
}
