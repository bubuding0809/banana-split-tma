import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";

const CURRENCIES = [
  { value: "SGD", label: "Singapore Dollar" },
  { value: "JPY", label: "Japanese Yen" },
  { value: "USD", label: "US Dollar" },
];

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Select items={CURRENCIES} defaultValue="SGD">
          <Cell render={<SelectTrigger aria-label="Currency" />}>
            <CellContent>
              <CellTitle>Currency</CellTitle>
            </CellContent>
            <CellAction>
              <SelectValue />
            </CellAction>
          </Cell>
          <SelectContent>
            {CURRENCIES.map(({ value, label }) => (
              <SelectItem key={value} value={value}>
                {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </SectionContent>
    </Section>
  );
}
