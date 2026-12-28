import { type ComponentProps, type ReactNode, useRef } from "react";
import { Drawer as DrawerPrimitive } from "@base-ui/react/drawer";
import { XIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { useMountedOpen } from "@repo/ui/hooks/use-mounted-open";
import { useSmoothHeight } from "@repo/ui/hooks/use-smooth-height";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

/**
 * A bottom sheet. Safe to mount already open (from a route or a URL): it still
 * slides up. To see it slide down, keep it mounted until
 * `onOpenChangeComplete(false)`.
 */
function Drawer({
  open,
  ...props
}: ComponentProps<typeof DrawerPrimitive.Root>) {
  const mountedOpen = useMountedOpen(open ?? false);
  return (
    <DrawerPrimitive.Root
      open={open === undefined ? undefined : mountedOpen}
      {...props}
    />
  );
}

const DrawerTrigger = DrawerPrimitive.Trigger;
const DrawerClose = DrawerPrimitive.Close;

/** The grab bar. Its own component, so the hook starts when the sheet mounts. */
function Handle() {
  const ref = useRef<HTMLDivElement>(null);
  useSmoothHeight(ref);
  return (
    <div
      ref={ref}
      aria-hidden
      className="bg-chevron android:mt-2.5 android:h-1 mx-auto mt-[5px] h-[5px] w-9 flex-none rounded-full"
    />
  );
}

function DrawerContent({
  className,
  children,
  ...props
}: PartProps<typeof DrawerPrimitive.Popup>) {
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Backdrop
        forceRender
        data-slot="drawer-overlay"
        className="ease-ios duration-450 data-ending-style:opacity-0 data-starting-style:opacity-0 data-swiping:duration-0 fixed inset-0 z-50 bg-black opacity-[calc(var(--scrim)*(1-var(--drawer-swipe-progress,0)))] transition-opacity"
      />
      <DrawerPrimitive.Viewport className="fixed inset-0 z-50 flex items-end justify-center">
        <DrawerPrimitive.Popup
          data-slot="drawer-content"
          className={cn(
            "bg-drawer text-foreground rounded-t-sheet ease-ios android:ease-[cubic-bezier(0.23,1,0.32,1)] android:duration-400 android:data-swiping:duration-0 translate-y-(--drawer-swipe-movement-y,0px) duration-450 data-ending-style:translate-y-full data-starting-style:translate-y-full data-swiping:duration-0 flex max-h-[88dvh] w-full max-w-[640px] flex-col overflow-hidden outline-none transition-[translate]",
            className
          )}
          {...props}
        >
          <Handle />
          {children}
        </DrawerPrimitive.Popup>
      </DrawerPrimitive.Viewport>
    </DrawerPrimitive.Portal>
  );
}

/**
 * Title in the middle, close button on the left, optional action on the right.
 * On Android the title is on the left and the close button comes last.
 */
function DrawerHeader({
  className,
  children,
  action,
  closeLabel = "Close",
  ...props
}: ComponentProps<"div"> & {
  action?: ReactNode;
  closeLabel?: string;
}) {
  return (
    <div
      data-slot="drawer-header"
      className={cn(
        "android:grid-cols-[minmax(0,1fr)_auto_auto] android:pl-[21px] android:pr-3 android:pt-2 android:pb-3 grid flex-none grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 pb-4 pt-1.5",
        className
      )}
      {...props}
    >
      <DrawerPrimitive.Close
        render={
          <Button
            variant="glass"
            size="icon"
            aria-label={closeLabel}
            className="android:order-last android:bg-transparent android:text-muted-foreground"
          />
        }
      >
        <XIcon className="size-[22px]" />
      </DrawerPrimitive.Close>
      <div className="android:text-left min-w-0 text-center">{children}</div>
      <div className="flex justify-end">{action}</div>
    </div>
  );
}

function DrawerTitle({
  className,
  ...props
}: PartProps<typeof DrawerPrimitive.Title>) {
  return (
    <DrawerPrimitive.Title
      data-slot="drawer-title"
      className={cn(
        "text-body android:text-heading truncate font-semibold",
        className
      )}
      {...props}
    />
  );
}

function DrawerDescription({
  className,
  ...props
}: PartProps<typeof DrawerPrimitive.Description>) {
  return (
    <DrawerPrimitive.Description
      data-slot="drawer-description"
      className={cn("text-caption text-muted-foreground", className)}
      {...props}
    />
  );
}

function DrawerBody({
  className,
  ...props
}: PartProps<typeof DrawerPrimitive.Content>) {
  return (
    <DrawerPrimitive.Content
      data-slot="drawer-body"
      // Lets keyboard users scroll a drawer that has nothing focusable in it.
      tabIndex={0}
      className={cn(
        "min-h-0 flex-1 overflow-y-auto overscroll-contain outline-none last:pb-[max(16px,env(safe-area-inset-bottom))]",
        className
      )}
      {...props}
    />
  );
}

function DrawerFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="drawer-footer"
      className={cn(
        "px-(--page-x) grid flex-none gap-2.5 pb-[max(16px,env(safe-area-inset-bottom))] pt-3",
        className
      )}
      {...props}
    />
  );
}

export {
  Drawer,
  DrawerBody,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
};
