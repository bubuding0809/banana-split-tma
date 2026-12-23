import {
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
  useCallback,
} from "react";
import { cn } from "@repo/ui/lib/utils";

/**
 * A row that scrolls sideways to reveal buttons. Uses native scroll snapping,
 * so momentum and vertical scrolling keep working on touch.
 */
function SwipeActions({
  className,
  children,
  actions,
  ...props
}: ComponentProps<"div"> & { actions: ReactNode }) {
  return (
    <div
      data-slot="swipe-actions"
      className={cn(
        "relative flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
      {...props}
    >
      <div className="relative w-full flex-none snap-start">{children}</div>
      <div
        data-slot="swipe-actions-tray"
        className="flex flex-none snap-end items-center pl-0.5 pr-2"
      >
        {actions}
      </div>
    </div>
  );
}

const swipeColors = {
  destructive: "bg-destructive",
  gray: "bg-[#8e8e93]",
  orange: "bg-[#ff9500]",
  primary: "bg-primary",
};

function SwipeAction({
  className,
  children,
  icon,
  color = "gray",
  onClick,
  ...props
}: ComponentProps<"button"> & {
  icon: ReactNode;
  color?: keyof typeof swipeColors;
}) {
  const handleClick = useCallback(
    (event: MouseEvent<HTMLButtonElement>) => {
      onClick?.(event);
      event.currentTarget
        .closest('[data-slot="swipe-actions"]')
        ?.scrollTo({ left: 0, behavior: "smooth" });
    },
    [onClick]
  );
  return (
    <button
      type="button"
      data-slot="swipe-action"
      onClick={handleClick}
      className={cn(
        "text-muted-foreground group/action flex w-[60px] cursor-pointer flex-col items-center gap-0.5 text-[12px] leading-[14px] outline-none",
        className
      )}
      {...props}
    >
      <span
        aria-hidden
        className={cn(
          "group-focus-visible/action:ring-primary/60 grid size-[50px] place-items-center rounded-full text-white group-focus-visible/action:ring-[3px] [&>svg]:size-[22px]",
          swipeColors[color]
        )}
      >
        {icon}
      </span>
      {children}
    </button>
  );
}

export { SwipeAction, SwipeActions };
