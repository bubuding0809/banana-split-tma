import { PencilIcon, Trash2Icon } from "lucide-react";
import {
  Cell,
  CellContent,
  CellDescription,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { SwipeAction, SwipeActions } from "@repo/ui/components/swipe-actions";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <SwipeActions
          actions={
            <>
              <SwipeAction color="orange" icon={<PencilIcon />}>
                Edit
              </SwipeAction>
              <SwipeAction color="destructive" icon={<Trash2Icon />}>
                Delete
              </SwipeAction>
            </>
          }
        >
          <Cell>
            <CellContent>
              <CellTitle>Ramen dinner</CellTitle>
              <CellDescription>Swipe this row left</CellDescription>
            </CellContent>
          </Cell>
        </SwipeActions>
      </SectionContent>
    </Section>
  );
}
