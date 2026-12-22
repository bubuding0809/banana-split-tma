import { Radio } from "@base-ui/react/radio";
import { RadioGroup as RadioGroupPrimitive } from "@base-ui/react/radio-group";
import { CheckIcon } from "lucide-react";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function RadioGroup({
  className,
  ...props
}: PartProps<typeof RadioGroupPrimitive>) {
  return (
    <RadioGroupPrimitive
      data-slot="radio-group"
      className={cn(className)}
      {...props}
    />
  );
}

/** A trailing check mark, as in iOS lists. Put it in a `<Cell render={<label />}>`. */
function RadioGroupItem({ className, ...props }: PartProps<typeof Radio.Root>) {
  return (
    <Radio.Root
      data-slot="radio-group-item"
      className={cn(
        "text-primary focus-visible:ring-primary/60 data-disabled:opacity-40 -my-px grid size-6 flex-none cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-[3px]",
        className
      )}
      {...props}
    >
      <Radio.Indicator
        keepMounted
        data-slot="radio-group-indicator"
        className="ease-press duration-473 data-unchecked:scale-40 data-unchecked:opacity-0 grid transition-[scale,opacity]"
      >
        <CheckIcon className="size-[22px]" strokeWidth={2.4} />
      </Radio.Indicator>
    </Radio.Root>
  );
}

export { RadioGroup, RadioGroupItem };
