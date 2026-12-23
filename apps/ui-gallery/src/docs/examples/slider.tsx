import { useState } from "react";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Slider } from "@repo/ui/components/slider";

export default function Example() {
  const [share, setShare] = useState(60);
  return (
    <Section>
      <SectionHeader>Your share: {share}%</SectionHeader>
      <SectionContent className="p-4">
        <Slider
          aria-label="Your share"
          value={share}
          onValueChange={setShare}
        />
      </SectionContent>
    </Section>
  );
}
