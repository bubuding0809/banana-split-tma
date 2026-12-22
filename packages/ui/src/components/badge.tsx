import type { ComponentProps } from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@repo/ui/lib/utils";

const badgeVariants = cva(
  "inline-flex flex-none items-center justify-center gap-1 whitespace-nowrap",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground",
        muted: "bg-muted text-foreground",
        success: "bg-success/15 text-success",
        destructive: "bg-destructive/15 text-destructive",
        info: "bg-primary/15 text-primary",
        purple: "bg-[#8f63e0]/18 text-[#9d75e8]",
        warning: "bg-warning/18 text-warning",
      },
      size: {
        count:
          "h-5 min-w-5 rounded-full px-1.5 text-[14px] leading-5 tabular-nums",
        label:
          "rounded-[10px] px-2 py-0.5 text-[13px] leading-[17px] font-medium",
        lg: "text-callout rounded-full px-3.5 py-1.5 font-medium",
      },
    },
    defaultVariants: { variant: "default", size: "count" },
  }
);

function Badge({
  className,
  variant,
  size,
  ...props
}: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant, size }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
