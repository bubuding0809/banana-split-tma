import { RepeatIcon } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/accordion";
import { CellContent, CellMedia, CellTitle } from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Accordion>
          <AccordionItem value="rent">
            <AccordionTrigger>
              <CellMedia>
                <IconTile color="green">
                  <RepeatIcon />
                </IconTile>
              </CellMedia>
              <CellContent>
                <CellTitle>Monthly rent</CellTitle>
              </CellContent>
            </AccordionTrigger>
            <AccordionContent className="pl-[61px]">
              Every month on the 1st, split between 4 people.
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      </SectionContent>
    </Section>
  );
}
