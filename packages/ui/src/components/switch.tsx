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
        // Android: a thin track under a larger thumb.
        "android:m-0 android:h-5 android:w-[37px] android:bg-transparent android:data-checked:bg-transparent android:before:-inset-3 android:after:absolute android:after:inset-x-[3px] android:after:top-[3px] android:after:h-3.5 android:after:rounded-full android:after:bg-(--switch-off) android:after:transition-colors android:after:duration-200 android:data-checked:after:bg-primary",
        "group/switch bg-muted data-checked:bg-success focus-visible:ring-primary/60 duration-250 data-disabled:opacity-40 relative -my-[3px] inline-block h-7 w-[63px] flex-none cursor-pointer rounded-full outline-none transition-colors before:absolute before:-inset-2 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="android:bg-card android:data-checked:border-primary android:data-checked:translate-x-[17px] android:border-(--switch-off) android:left-0 android:top-0 android:z-1 android:size-5 android:border-2 android:shadow-none android:transition-[translate,border-color] android:duration-250 android:ease-[cubic-bezier(0.25,0.1,0.25,1)] android:group-active/switch:scale-100 duration-350 data-checked:translate-x-5 absolute left-0.5 top-0.5 h-6 w-[39px] rounded-full bg-white shadow-[0_1px_4px_rgb(0_0_0/0.12)] transition-[translate,scale] ease-[cubic-bezier(0.3,1.25,0.5,1)] group-active/switch:scale-x-[1.12] group-active/switch:scale-y-[1.2]"
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
