import { Section, SectionContent } from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";

export default function Example() {
  return (
    <Section>
      <SectionContent>
        <p className="p-4">You paid $98.00</p>
        <Separator />
        <div className="flex h-11 items-center justify-center gap-4">
          <span>4 people</span>
          <Separator orientation="vertical" />
          <span>14 Dec</span>
        </div>
      </SectionContent>
    </Section>
  );
}
