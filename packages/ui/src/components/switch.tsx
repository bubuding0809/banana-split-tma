import { Switch as SwitchPrimitive } from "@base-ui/react/switch";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function Switch({
  className,
  ...props
}: PartProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "group/switch bg-muted data-checked:bg-success focus-visible:ring-primary/60 duration-250 data-disabled:opacity-40 relative -my-[3px] inline-block h-7 w-[63px] flex-none cursor-pointer rounded-full outline-none transition-colors before:absolute before:-inset-2 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="duration-350 data-checked:translate-x-5 absolute left-0.5 top-0.5 h-6 w-[39px] rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.12)] transition-[translate,scale] ease-[cubic-bezier(0.3,1.25,0.5,1)] group-active/switch:scale-x-[1.12] group-active/switch:scale-y-[1.2]"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
