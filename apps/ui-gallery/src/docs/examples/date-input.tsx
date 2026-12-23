import { useState } from "react";
import {
  Cell,
  CellAction,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { Section, SectionContent } from "@repo/ui/components/section";

export default function Example() {
  const [date, setDate] = useState("2026-12-14");
  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellContent>
            <CellTitle>Date</CellTitle>
          </CellContent>
          <CellAction>
            <DateInput
              aria-label="Date"
              value={date}
              onChange={(event) => setDate(event.target.value)}
            >
              {date
                ? new Date(date).toLocaleDateString("en-GB", {
                    dateStyle: "medium",
                    timeZone: "UTC",
                  })
                : "None"}
            </DateInput>
          </CellAction>
        </Cell>
      </SectionContent>
    </Section>
  );
}
