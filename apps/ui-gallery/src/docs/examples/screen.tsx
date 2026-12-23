import { Cell, CellContent, CellTitle } from "@repo/ui/components/cell";
import { Screen } from "@repo/ui/components/screen";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  return (
    <Screen className="py-6">
      <Section>
        <SectionContent>
          <Cell>
            <CellContent>
              <CellTitle>Your page goes in here</CellTitle>
            </CellContent>
          </Cell>
        </SectionContent>
      </Section>
    </Screen>
  );
}
