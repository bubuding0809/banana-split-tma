import { useState } from "react";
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
import { useSaveUser } from "@/hooks/useSaveSettings";

interface BaseCurrencyFieldProps {
  userId: number;
  currentBaseCurrency: string;
}

export default function BaseCurrencyField({
  userId,
  currentBaseCurrency,
}: BaseCurrencyFieldProps) {
  const [open, setOpen] = useState(false);

  const updateUser = useSaveUser(userId);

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
