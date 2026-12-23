import {
  Cell,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellMedia variant="avatar">
            <EmojiTile>🍜</EmojiTile>
          </CellMedia>
          <CellContent>
            <CellTitle>Ramen dinner</CellTitle>
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
  );
}
