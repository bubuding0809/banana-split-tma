import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Stepper } from "@repo/ui/components/stepper";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellContent>
            <CellTitle>Shares</CellTitle>
          </CellContent>
          <CellAction>
            <Stepper aria-label="Shares" defaultValue={2} min={0} max={9} />
          </CellAction>
        </Cell>
      </SectionContent>
    </Section>
  );
}
