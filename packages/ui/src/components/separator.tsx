import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

/** Rows draw their own separators. Use this between other content. */
function Separator({
  className,
  orientation = "horizontal",
  ...props
}: PartProps<typeof SeparatorPrimitive>) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      orientation={orientation}
      className={cn(
        orientation === "horizontal"
          ? "hairline"
          : "bg-border w-px flex-none self-stretch",
        className
      )}
      {...props}
    />
  );
}

export { Separator };
