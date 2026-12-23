import type { ComponentProps } from "react";
import { cn } from "@repo/ui/lib/utils";

function Section({ className, ...props }: ComponentProps<"section">) {
  return (
    <section
      data-slot="section"
      className={cn("mx-4 mb-6", className)}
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
      className={cn(
        "flex justify-between gap-3 px-4",
        variant === "label"
          ? "text-caption text-section-label pb-[7px] font-normal"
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
        "text-caption text-section-label px-4 pt-[7px]",
        variant === "error" && "text-destructive",
        className
      )}
      {...props}
    />
  );
}

export { Section, SectionContent, SectionFooter, SectionHeader };
