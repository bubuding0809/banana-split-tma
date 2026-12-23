import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Spinner({
  className,
  "aria-label": label = "Loading",
  ...props
}: ComponentProps<"svg">) {
  return (
    <svg
      data-slot="spinner"
      role="status"
      aria-label={label}
      viewBox="0 0 24 24"
      className={cn("animate-ui-spin size-[22px] flex-none", className)}
      {...props}
    >
      <circle
        cx="12"
        cy="12"
        r="9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeDasharray="42 60"
      />
    </svg>
  );
}

export { Spinner };
