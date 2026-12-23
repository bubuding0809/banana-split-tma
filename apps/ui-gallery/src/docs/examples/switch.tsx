import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Switch } from "@repo/ui/components/switch";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Cell render={<label />}>
          <CellContent>
            <CellTitle>Simplify debts</CellTitle>
            <CellDescription>Fewer payments, same result</CellDescription>
          </CellContent>
          <CellAction>
            <Switch defaultChecked />
          </CellAction>
        </Cell>
      </SectionContent>
    </Section>
  );
}
