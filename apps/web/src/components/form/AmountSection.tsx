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
import { cn } from "@repo/ui/lib/utils";
import CurrencyDrawer from "@/components/ui/CurrencyDrawer";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import { trpc } from "@/utils/trpc";
import BananaHeader from "./BananaHeader";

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
  /** What Banana says about the picked currency. */
  remark?: { text: string; id: number };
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
  remark,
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
      {/* Banana only drops by, so nothing below may move for it. */}
      <div className="relative">
        <SectionHeader className={cn((error || remark) && "invisible")}>
          Amount
        </SectionHeader>
        {(error || remark) && (
          <div className="absolute inset-x-0 bottom-0">
            <BananaHeader
              banana="wise-elder"
              error={error}
              errorId={errorId}
              remark={remark}
              tries={tries}
            >
              Amount
            </BananaHeader>
          </div>
        )}
      </div>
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
        <Separator className="android:ml-[21px] android:mr-0 mx-4" />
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
          // Banana's tag points at it already, so nothing turns red.
          className="[&_input[aria-invalid]]:placeholder:text-muted-foreground/50 [&_input[aria-invalid]]:text-inherit"
        />
        {children}
      </SectionContent>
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
