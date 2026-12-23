import { Popover as PopoverPrimitive } from "@base-ui/react/popover";
import { popupClass } from "@repo/ui/lib/menu-styles";
import type { PartProps } from "@repo/ui/lib/types";
import { CollisionPadding } from "@repo/ui/lib/collision-padding";
import { cn } from "@repo/ui/lib/utils";

const Popover = PopoverPrimitive.Root;
const PopoverTrigger = PopoverPrimitive.Trigger;

function PopoverContent({
  className,
  align = "center",
  side = "top",
  sideOffset = 8,
  ...props
}: PartProps<typeof PopoverPrimitive.Popup> &
  Pick<PopoverPrimitive.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <PopoverPrimitive.Portal>
      <CollisionPadding>
        {(padding) => (
          <PopoverPrimitive.Positioner
            className="z-60"
            align={align}
            side={side}
            sideOffset={sideOffset}
            collisionPadding={padding}
          >
            <PopoverPrimitive.Popup
              data-slot="popover-content"
              className={cn(
                popupClass,
                "text-callout max-w-[270px] px-[18px] py-3.5",
                className
              )}
              {...props}
            />
          </PopoverPrimitive.Positioner>
        )}
      </CollisionPadding>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverContent, PopoverTrigger };
