import type { ComponentProps } from "react";
import { XIcon } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";

function Banner({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="banner"
      className={cn(
        "[&>svg]:text-primary flex gap-3 py-3.5 pl-4 pr-1.5 [&>svg]:size-6 [&>svg]:flex-none",
        className
      )}
      {...props}
    />
  );
}

function BannerContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="banner-content"
      className={cn("min-w-0 flex-1", className)}
      {...props}
    />
  );
}

function BannerTitle({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="banner-title"
      className={cn("text-body font-semibold", className)}
      {...props}
    />
  );
}

function BannerDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="banner-description"
      className={cn("text-callout text-muted-foreground mt-0.5", className)}
      {...props}
    />
  );
}

function BannerClose({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      data-slot="banner-close"
      aria-label="Dismiss"
      className={cn(
        "text-muted-foreground focus-visible:ring-primary/60 -my-2 grid size-11 flex-none cursor-pointer place-items-center rounded-full outline-none focus-visible:ring-[3px]",
        className
      )}
      {...props}
    >
      <XIcon className="size-[18px]" />
    </button>
  );
}

export { Banner, BannerClose, BannerContent, BannerDescription, BannerTitle };
