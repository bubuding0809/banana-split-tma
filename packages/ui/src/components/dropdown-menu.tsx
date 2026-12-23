import { Menu } from "@base-ui/react/menu";
import { itemClass, popupClass } from "@repo/ui/lib/menu-styles";
import type { PartProps } from "@repo/ui/lib/types";
import { CollisionPadding } from "@repo/ui/lib/collision-padding";
import { cn } from "@repo/ui/lib/utils";

const DropdownMenu = Menu.Root;
const DropdownMenuTrigger = Menu.Trigger;

function DropdownMenuContent({
  className,
  align = "end",
  side = "bottom",
  sideOffset = 8,
  ...props
}: PartProps<typeof Menu.Popup> &
  Pick<Menu.Positioner.Props, "align" | "side" | "sideOffset">) {
  return (
    <Menu.Portal>
      <CollisionPadding>
        {(padding) => (
          <Menu.Positioner
            className="z-60 outline-none"
            align={align}
            side={side}
            sideOffset={sideOffset}
            collisionPadding={padding}
          >
            <Menu.Popup
              data-slot="dropdown-menu-content"
              className={cn(popupClass, "min-w-[230px]", className)}
              {...props}
            />
          </Menu.Positioner>
        )}
      </CollisionPadding>
    </Menu.Portal>
  );
}

function DropdownMenuItem({
  className,
  variant = "default",
  ...props
}: PartProps<typeof Menu.Item> & { variant?: "default" | "destructive" }) {
  return (
    <Menu.Item
      data-slot="dropdown-menu-item"
      className={cn(
        itemClass,
        variant === "destructive" && "text-destructive",
        className
      )}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: PartProps<typeof Menu.Separator>) {
  return (
    <Menu.Separator
      data-slot="dropdown-menu-separator"
      className={cn("hairline mx-5 my-2", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
};
