import { Cell, CellContent, CellMedia } from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <Cell>
          <CellMedia variant="avatar">
            <Skeleton className="size-10 rounded-full" />
          </CellMedia>
          <CellContent className="gap-2">
            <Skeleton className="w-36" />
            <Skeleton className="h-3 w-52" />
          </CellContent>
        </Cell>
      </SectionContent>
    </Section>
  );
}
