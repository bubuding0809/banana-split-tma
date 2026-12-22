import { useState } from "react";
import { BarChart } from "@repo/ui/components/bar-chart";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { SplitBar } from "@repo/ui/components/split-bar";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";

const dollars = (value: number) => `$${value.toFixed(2)}`;

export const SplitDemo = () => (
  <Section>
    <SectionContent className="grid gap-4 p-4">
      <SplitBar
        aria-label="You owe $63.20 and are owed $94.00"
        segments={[
          { value: 63.2, tone: "destructive" },
          { value: 94, tone: "success" },
        ]}
      />
      <SplitBar
        aria-label="You owe $0.05 and are owed $900.00"
        segments={[
          { value: 0.05, tone: "destructive" },
          { value: 900, tone: "success" },
        ]}
      />
      <SplitBar aria-label="Nothing owed" segments={[]} />
    </SectionContent>
  </Section>
);

const BY_CATEGORY = [
  { key: "stay", label: "🏨 Stay", value: 184, count: 2 },
  { key: "fun", label: "🎟️ Fun", value: 111, count: 3 },
  { key: "food", label: "🍜 Food", value: 82, count: 4 },
  { key: "home", label: "🏠 Home", value: 0.4, count: 1 },
];
const BY_DAY = Array.from({ length: 12 }, (_, index) => ({
  key: String(index),
  label: `${index + 6} Dec`,
  value: [12, 40, 0, 96, 31, 18, 77, 52, 9, 24, 60, 15][index] ?? 0,
  count: 1,
}));

export const BarDemo = () => {
  const [view, setView] = useState("category");
  const data = view === "category" ? BY_CATEGORY : BY_DAY;
  const total = data.reduce((sum, { value }) => sum + value, 0);
  return (
    <Section>
      <Tabs value={view} onValueChange={(value) => setView(String(value))}>
        <TabsList className="mx-4 mb-4" aria-label="View">
          <TabsTrigger value="category">Category</TabsTrigger>
          <TabsTrigger value="date">Date</TabsTrigger>
        </TabsList>
      </Tabs>
      <SectionHeader>Total {dollars(total)}</SectionHeader>
      <SectionContent>
        <BarChart
          aria-label={`Spending by ${view}`}
          orientation={view === "category" ? "horizontal" : "vertical"}
          data={data}
          formatValue={dollars}
          renderDetail={({ value, count }) =>
            `${count} expenses, ${Math.round((value / total) * 100)}% of total`
          }
        />
      </SectionContent>
    </Section>
  );
};
