import { EqualIcon, PieChartIcon } from "lucide-react";
import {
  OptionCard,
  OptionCardDescription,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import { Section } from "@repo/ui/components/section";

export default function Example() {
  return (
    <Section><OptionCardGroup defaultValue="equal" aria-label="Split by">
      <OptionCard value="equal">
        <EqualIcon aria-hidden />
        <OptionCardTitle>Equal</OptionCardTitle>
        <OptionCardDescription>Same for everyone</OptionCardDescription>
      </OptionCard>
      <OptionCard value="shares">
        <PieChartIcon aria-hidden />
        <OptionCardTitle>Shares</OptionCardTitle>
        <OptionCardDescription>Some pay more</OptionCardDescription>
      </OptionCard>
    </OptionCardGroup></Section>
  );
}
