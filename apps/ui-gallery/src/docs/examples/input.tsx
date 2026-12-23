import { useState } from "react";
import { Cell } from "@repo/ui/components/cell";
import { Input, SearchInput, Textarea } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
} from "@repo/ui/components/section";

export default function Example() {
  const [name, setName] = useState("");
  return (
    <>
      <SearchInput
        className="mx-4 mb-6"
        placeholder="Search"
        aria-label="Search"
      />
      <Section>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              placeholder="Description"
              aria-label="Description"
              maxLength={60}
              value={name}
              onValueChange={setName}
            />
          </Cell>
          <Cell render={<label />}>
            <Textarea placeholder="Notes" aria-label="Notes" />
          </Cell>
        </SectionContent>
        <SectionFooter>{name.length}/60 characters</SectionFooter>
      </Section>
    </>
  );
}
