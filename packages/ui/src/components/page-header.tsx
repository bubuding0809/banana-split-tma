import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

/** Centered hero: photo, name, details. The top of Telegram's profile screen. */
function PageHeader({ className, ...props }: ComponentProps<"header">) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        "mx-6 mb-6 flex flex-col items-center text-center",
        className
      )}
      {...props}
    />
  );
}

function PageHeaderMedia({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="page-header-media"
      className={cn("mb-3", className)}
      {...props}
    />
  );
}

function PageHeaderTitle({
  className,
  size = "default",
  ...props
}: ComponentProps<"h1"> & { size?: "default" | "sm" }) {
  return (
    <h1
      data-slot="page-header-title"
      className={cn(
        "wrap-anywhere max-w-full font-semibold",
        size === "default" ? "text-title" : "text-heading",
        className
      )}
      {...props}
    />
  );
}

function PageHeaderDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="page-header-description"
      className={cn("text-body text-muted-foreground mt-0.5", className)}
      {...props}
    />
  );
}

/** The big number on a balance or summary page. */
function PageHeaderAmount({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="page-header-amount"
      className={cn(
        "text-hero wrap-anywhere mb-0.5 mt-3 max-w-full font-semibold tabular-nums",
        className
      )}
      {...props}
    />
  );
}

export {
  PageHeader,
  PageHeaderAmount,
  PageHeaderDescription,
  PageHeaderMedia,
  PageHeaderTitle,
};
