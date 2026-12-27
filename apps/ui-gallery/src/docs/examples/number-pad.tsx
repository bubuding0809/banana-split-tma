import { useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import { NumberPad } from "@repo/ui/components/number-pad";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  const [amount, setAmount] = useState("48.6");
  return (
    <Section>
      <SectionContent className="mb-3">
        <AmountInput
          aria-label="Amount"
          inputMode="none"
          currency="SGD"
          value={amount}
          onValueChange={setAmount}
        />
      </SectionContent>
      <NumberPad value={amount} onValueChange={setAmount} />
    </Section>
  );
}
