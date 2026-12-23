import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@repo/ui/components/drawer";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  return (
    <div className="p-4">
      <Drawer>
        <DrawerTrigger render={<Button className="w-full" />}>
          Show expense
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader>
            <DrawerTitle>Ramen dinner</DrawerTitle>
          </DrawerHeader>
          <DrawerBody>
            <Section>
              <SectionContent>
                <Cell>
                  <CellContent>
                    <CellTitle>Total</CellTitle>
                  </CellContent>
                  <CellAction>$98.00</CellAction>
                </Cell>
              </SectionContent>
            </Section>
          </DrawerBody>
          <DrawerFooter>
            <DrawerClose render={<Button />}>Done</DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    </div>
  );
}
