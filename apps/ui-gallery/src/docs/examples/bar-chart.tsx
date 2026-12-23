import { BarChart } from "@repo/ui/components/bar-chart";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";

const SPENDING = [
  { key: "stay", label: "🏨 Stay", value: 184 },
  { key: "fun", label: "🎟️ Fun", value: 111 },
  { key: "food", label: "🍜 Food", value: 82 },
];

export default function Example() {
  return (
    <Section>
      <SectionHeader>Spending</SectionHeader>
      <SectionContent>
        <BarChart
          aria-label="Spending by category"
          data={SPENDING}
          formatValue={(value) => `$${value}`}
        />
      </SectionContent>
    </Section>
  );
}
