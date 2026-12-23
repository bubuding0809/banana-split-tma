import { Select as SelectPrimitive } from "@base-ui/react/select";
import { CheckIcon, ChevronsUpDownIcon } from "lucide-react";
import { itemClass, popupClass } from "@repo/ui/lib/menu-styles";
import type { PartProps } from "@repo/ui/lib/types";
import { CollisionPadding } from "@repo/ui/lib/collision-padding";
import { cn } from "@repo/ui/lib/utils";

const Select = SelectPrimitive.Root;

/**
 * Use as a cell: `<Cell render={<SelectTrigger aria-label="Currency" />}>`.
 * Needs a label, because comboboxes are not named by their content.
 */
function SelectTrigger({
  className,
  ...props
}: PartProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn("cursor-pointer outline-none", className)}
      {...props}
    />
  );
}

function SelectValue({
  className,
  ...props
}: PartProps<typeof SelectPrimitive.Value>) {
  return (
    <span
      data-slot="select-value"
      className="flex min-w-0 items-center gap-1.5"
    >
      <SelectPrimitive.Value className={cn("truncate", className)} {...props} />
      <SelectPrimitive.Icon className="flex">
        <ChevronsUpDownIcon className="size-4" />
      </SelectPrimitive.Icon>
    </span>
  );
}

function SelectContent({
  className,
  align = "end",
  side = "bottom",
  sideOffset = 4,
  ...props
}: PartProps<typeof SelectPrimitive.Popup> &
  Pick<SelectPrimitive.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <SelectPrimitive.Portal>
      <CollisionPadding>
        {(padding) => (
          <SelectPrimitive.Positioner
            className="z-60 outline-none"
            align={align}
            side={side}
            sideOffset={sideOffset}
            collisionPadding={padding}
            alignItemWithTrigger={false}
          >
            <SelectPrimitive.Popup
              data-slot="select-content"
              className={cn(popupClass, "min-w-[230px]", className)}
              {...props}
            />
          </SelectPrimitive.Positioner>
        )}
      </CollisionPadding>
    </SelectPrimitive.Portal>
  );
}

function SelectItem({
  className,
  children,
  ...props
}: PartProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(itemClass, className)}
      {...props}
    >
      <span className="grid w-[18px] flex-none">
        <SelectPrimitive.ItemIndicator>
          <CheckIcon className="size-[18px]" strokeWidth={2.6} />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue };
