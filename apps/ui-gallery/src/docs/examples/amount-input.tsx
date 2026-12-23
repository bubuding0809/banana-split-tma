import { useState } from "react";
import { AmountInput } from "@repo/ui/components/amount-input";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  const [amount, setAmount] = useState("48.60");
  return (
    <Section>
      <SectionContent>
        <AmountInput
          aria-label="Amount"
          currency="SGD"
          value={amount}
          onValueChange={setAmount}
        />
      </SectionContent>
    </Section>
  );
}
