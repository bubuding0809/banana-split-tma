import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Section({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="section"
      className={cn("mx-(--page-x) mb-(--section-gap)", className)}
      {...props}
    />
  );
}

function SectionHeader({
  className,
  variant = "label",
  ...props
}: ComponentProps<"h2"> & {
  /** `title` is the larger heading above long lists, like "December". */
  variant?: "label" | "title";
}) {
  return (
    <h2
      data-slot="section-header"
      data-variant={variant}
      className={cn(
        "flex justify-between gap-3 px-4",
        variant === "label"
          ? [
              "text-caption text-section-label pb-[7px] font-normal",
              "android:text-callout android:font-medium",
              // Android puts it inside the card.
              "android:has-[+[data-slot=section-content]]:bg-card android:has-[+[data-slot=section-content]]:rounded-t-card android:has-[+[data-slot=section-content]]:px-[21px] android:has-[+[data-slot=section-content]]:pt-[13px] android:has-[+[data-slot=section-content]]:pb-2",
            ]
          : "text-body text-foreground pb-[9px] font-semibold",
        className
      )}
      {...props}
    />
  );
}

function SectionContent({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="section-content"
      className={cn(
        "rounded-card bg-card text-foreground relative overflow-hidden",
        // The -1px hides the seam between the two parts of the card.
        "android:[[data-slot=section-header][data-variant=label]+&]:-mt-px android:[[data-slot=section-header][data-variant=label]+&]:rounded-t-none",
        className
      )}
      {...props}
    />
  );
}

function SectionFooter({
  className,
  variant = "default",
  ...props
}: ComponentProps<"p"> & { variant?: "default" | "error" }) {
  return (
    <p
      data-slot="section-footer"
      role={variant === "error" ? "alert" : undefined}
      className={cn(
        "text-caption text-note android:text-callout android:px-[21px] android:pt-2.5 px-4 pt-[7px]",
        variant === "error" && "text-destructive",
        className
      )}
      {...props}
    />
  );
}

export { Section, SectionContent, SectionFooter, SectionHeader };
