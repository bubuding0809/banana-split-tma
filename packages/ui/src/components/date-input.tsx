import type { ComponentProps, ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

type DateInputProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  type?: "date" | "time";
  /** What to show, e.g. "14 Dec 2026". The picker itself is the system one. */
  children: ReactNode;
};

/**
 * Shows formatted text and opens the system date picker. The real input covers
 * the nearest positioned parent, so inside a `Cell` the whole row opens it.
 */
function DateInput({
  className,
  type = "date",
  children,
  onClick,
  ...props
}: DateInputProps) {
  return (
    <span data-slot="date-input" className={cn("peer", className)}>
      <input
        data-slot="input"
        type={type}
        onClick={(event) => {
          onClick?.(event);
          if (event.defaultPrevented) return;
          try {
            // Desktop browsers only open the picker from the calendar icon.
            event.currentTarget.showPicker?.();
          } catch {
            // Not allowed in cross-origin frames. Typing still works.
          }
        }}
        className="z-1 peer absolute inset-0 size-full cursor-pointer appearance-none text-[16px] opacity-0"
        {...props}
      />
      <span
        aria-hidden
        className="peer-focus-visible:text-primary peer-disabled:opacity-40"
      >
        {children}
      </span>
    </span>
  );
}

export { DateInput };
