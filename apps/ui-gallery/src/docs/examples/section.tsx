import { Cell, CellContent, CellTitle } from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";

export default function Example() {
  return (
    <>
      <Section>
        <SectionHeader>Group</SectionHeader>
        <SectionContent>
          <Cell>
            <CellContent>
              <CellTitle>Members</CellTitle>
            </CellContent>
          </Cell>
          <Cell>
            <CellContent>
              <CellTitle>Currency</CellTitle>
            </CellContent>
          </Cell>
        </SectionContent>
        <SectionFooter>Only this group can see these.</SectionFooter>
      </Section>
      <Section>
        <SectionHeader variant="title">December</SectionHeader>
        <SectionContent>
          <Cell>
            <CellContent>
              <CellTitle>Ramen dinner</CellTitle>
            </CellContent>
          </Cell>
        </SectionContent>
      </Section>
    </>
  );
}
