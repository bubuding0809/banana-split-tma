import { swipeBehavior } from "@telegram-apps/sdk-react";
import { type ComponentProps, type ReactNode, useEffect } from "react";
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from "@repo/ui/components/drawer";
import { useBackButton } from "./use-back-button";
import { useHideBottomButtons } from "./use-bottom-button";

let openDrawers = 0;

/** Telegram's own swipe down closes the app, and would win over the drag. */
const useSwipeLock = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    if (!swipeBehavior.isMounted()) swipeBehavior.mount.ifAvailable();
    if (openDrawers++ === 0) swipeBehavior.disableVertical.ifAvailable();
    return () => {
      if (--openDrawers === 0) swipeBehavior.enableVertical.ifAvailable();
    };
  }, [active]);
};

interface TelegramDrawerProps extends Pick<
  ComponentProps<typeof Drawer>,
  "onOpenChangeComplete"
> {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  /** Right side of the header. */
  action?: ReactNode;
  /** `<DrawerBody>` and, if there are buttons, `<DrawerFooter>`. */
  children: ReactNode;
}

/** A drawer that closes with Telegram's Back button. */
export const TelegramDrawer = ({
  open,
  onOpenChange,
  onOpenChangeComplete,
  title,
  action,
  children,
}: TelegramDrawerProps) => {
  useBackButton(() => onOpenChange(false), { active: open, overlay: true });
  useHideBottomButtons(open);
  useSwipeLock(open);
  return (
    <Drawer
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={onOpenChangeComplete}
    >
      <DrawerContent>
        <DrawerHeader action={action}>
          <DrawerTitle>{title}</DrawerTitle>
        </DrawerHeader>
        {children}
      </DrawerContent>
    </Drawer>
  );
};
