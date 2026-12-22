import { Checkbox as CheckboxPrimitive } from "@base-ui/react/checkbox";
import { CheckIcon } from "lucide-react";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function Checkbox({
  className,
  ...props
}: PartProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "border-chevron data-checked:border-primary data-checked:bg-primary focus-visible:ring-primary/60 data-disabled:opacity-40 relative grid size-6 flex-none cursor-pointer place-items-center rounded-full border-[1.5px] text-white outline-none transition-colors duration-200 before:absolute before:-inset-2.5 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        keepMounted
        data-slot="checkbox-indicator"
        className="ease-press duration-473 data-unchecked:scale-0 grid transition-[scale]"
      >
        <CheckIcon className="size-[15px]" strokeWidth={3.4} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export { Checkbox };
