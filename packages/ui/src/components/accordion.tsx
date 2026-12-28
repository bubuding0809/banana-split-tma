import { Accordion as AccordionPrimitive } from "@base-ui/react/accordion";
import { ChevronDownIcon } from "lucide-react";
import { Cell } from "@repo/ui/components/cell";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const Accordion = AccordionPrimitive.Root;

function AccordionItem({
  className,
  ...props
}: PartProps<typeof AccordionPrimitive.Item>) {
  return (
    <AccordionPrimitive.Item
      data-slot="accordion-item"
      className={cn("relative", className)}
      {...props}
    />
  );
}

/** Takes the same children as a `Cell`. */
function AccordionTrigger({
  className,
  children,
  ...props
}: PartProps<typeof AccordionPrimitive.Trigger>) {
  return (
    <AccordionPrimitive.Header render={<div />}>
      <Cell
        render={<AccordionPrimitive.Trigger {...props} />}
        className={cn("group/trigger", className)}
      >
        {children}
        <ChevronDownIcon
          aria-hidden
          className="text-chevron group-data-panel-open/trigger:rotate-180 ml-3 size-5 flex-none transition-[rotate] duration-300"
          strokeWidth={2.2}
        />
      </Cell>
    </AccordionPrimitive.Header>
  );
}

function AccordionContent({
  className,
  children,
  ...props
}: PartProps<typeof AccordionPrimitive.Panel>) {
  return (
    <AccordionPrimitive.Panel
      data-slot="accordion-content"
      className="ease-ios h-(--accordion-panel-height) data-ending-style:h-0 data-starting-style:h-0 overflow-hidden transition-[height] duration-300"
      {...props}
    >
      <div
        className={cn(
          "text-callout text-muted-foreground android:px-[21px] px-4 pb-[15px]",
          className
        )}
      >
        {children}
      </div>
    </AccordionPrimitive.Panel>
  );
}

export { Accordion, AccordionContent, AccordionItem, AccordionTrigger };
