import { useState } from "react";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";

const PEOPLE = ["Alex Carter", "Sam Wilson", "Jamie Lee"];

export default function Example() {
  const [picked, setPicked] = useState(["Alex Carter"]);
  return (
    <Section>
      <SectionContent>
        {PEOPLE.map((name) => (
          <Cell key={name} render={<label />}>
            <CellContent>
              <CellTitle>{name}</CellTitle>
            </CellContent>
            <CellAction>
              <Checkbox
                checked={picked.includes(name)}
                onCheckedChange={(checked) =>
                  setPicked(
                    checked
                      ? [...picked, name]
                      : picked.filter((item) => item !== name)
                  )
                }
              />
            </CellAction>
          </Cell>
        ))}
      </SectionContent>
      <SectionFooter>{picked.length} selected</SectionFooter>
    </Section>
  );
}
