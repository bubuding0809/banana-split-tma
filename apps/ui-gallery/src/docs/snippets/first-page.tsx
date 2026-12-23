import {
  Cell,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Screen } from "@repo/ui/components/screen";
import { Section, SectionContent } from "@repo/ui/components/section";

export const Settings = () => (
  <Screen className="py-6">
    <Section>
      <SectionContent>
        <Cell render={<button type="button" />}>
          <CellContent>
            <CellTitle>Members</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
      </SectionContent>
    </Section>
  </Screen>
);
