import { Section, SectionContent } from "@repo/ui/components/section";
import { SplitBar } from "@repo/ui/components/split-bar";

export default function Example() {
  return (
    <Section>
      <SectionContent className="p-4">
        <SplitBar
          aria-label="You owe $63 and are owed $94"
          segments={[
            { value: 63, tone: "destructive" },
            { value: 94, tone: "success" },
          ]}
        />
      </SectionContent>
    </Section>
  );
}
