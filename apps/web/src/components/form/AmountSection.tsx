import { initData, useSignal } from "@telegram-apps/sdk-react";
import { Coins } from "lucide-react";
import { type ReactNode, useId, useRef, useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import {
  Cell,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import { trpc } from "@/utils/trpc";
import BananaHeader from "./BananaHeader";
import { FormErrors } from "./FormCells";

interface AmountSectionProps {
  chatId: number;
  amount: string;
  currency: string;
  onAmountChange: (amount: string) => void;
  onCurrencyChange: (currency: string) => void;
  onBlur?: () => void;
  error?: string | false;
  /** How often the user tried to go on. Each time focuses a wrong amount. */
  tries: number;
  autoFocus?: boolean;
  /** Banana says what is wrong, in place of the red text. */
  bananaErrors?: boolean;
  /** Below the amount. */
  children?: ReactNode;
}

/** The currency and the amount, shared by the expense and payment forms. */
const AmountSection = ({
  chatId,
  amount,
  currency,
  onAmountChange,
  onCurrencyChange,
  onBlur,
  error,
  tries,
  autoFocus = false,
  bananaErrors = false,
  children,
}: AmountSectionProps) => {
  const tUserData = useSignal(initData.user);
  const [picking, setPicking] = useState(false);
  const { data: chat } = trpc.chat.getChat.useQuery({ chatId });
  const { data: currencies } = trpc.currency.getSupportedCurrencies.useQuery(
    {}
  );
  const info = currencies?.find(({ code }) => code === currency);
  const baseCurrency = chat?.baseCurrency || "SGD";

  const errorId = useId();
  const input = useRef<HTMLInputElement>(null);
  useFocusFirstProblem(input, tries, Boolean(error));

  return (
    <Section>
      {bananaErrors && error ? (
        <BananaHeader
          banana={null}
          error={error}
          errorId={errorId}
          tries={tries}
        >
          Amount
        </BananaHeader>
      ) : (
        <SectionHeader>Amount</SectionHeader>
      )}
      <SectionContent>
        <Cell
          render={<button type="button" onClick={() => setPicking(true)} />}
        >
          <CellMedia>
            {info ? (
              <CurrencyFlag
                countryCode={info.countryCode}
                flagEmoji={info.flagEmoji}
                size={28}
              />
            ) : (
              <Coins strokeWidth={1.8} />
            )}
          </CellMedia>
          <CellContent>
            <CellTitle>{info?.name ?? currency}</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
        <Separator className="mx-4" />
        <AmountInput
          ref={input}
          autoFocus={autoFocus}
          aria-label="Amount"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={amount}
          currency={currency}
          onValueChange={onAmountChange}
          onBlur={onBlur}
          className={
            bananaErrors
              ? "[&_input[aria-invalid]]:placeholder:text-muted-foreground/50 [&_input[aria-invalid]]:text-inherit"
              : undefined
          }
        />
        {children}
      </SectionContent>
      {!bananaErrors && <FormErrors id={errorId} list={[error]} />}
      <CurrencyDrawer
        open={picking}
        onOpenChange={setPicking}
        selectedCurrency={currency}
        onCurrencySelect={onCurrencyChange}
        userId={tUserData?.id ?? 0}
        chatId={chatId}
        featuredCurrencies={[baseCurrency]}
      />
    </Section>
  );
};

export default AmountSection;
