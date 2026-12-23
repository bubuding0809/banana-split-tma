import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";

export default function Example() {
  return (
    <Section>
      <SectionHeader id="split">Split</SectionHeader>
      <SectionContent>
        <RadioGroup defaultValue="equal" aria-labelledby="split">
          <Cell render={<label />}>
            <CellContent>
              <CellTitle>Equally</CellTitle>
            </CellContent>
            <CellAction>
              <RadioGroupItem value="equal" />
            </CellAction>
          </Cell>
          <Cell render={<label />}>
            <CellContent>
              <CellTitle>By shares</CellTitle>
            </CellContent>
            <CellAction>
              <RadioGroupItem value="shares" />
            </CellAction>
          </Cell>
        </RadioGroup>
      </SectionContent>
    </Section>
  );
}
