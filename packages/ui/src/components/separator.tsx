import { Separator as SeparatorPrimitive } from "@base-ui/react/separator";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

/** Rows draw their own separators. Use this between other content. */
function Separator({
  className,
  ...props
}: PartProps<typeof SeparatorPrimitive>) {
  return (
    <SeparatorPrimitive
      data-slot="separator"
      className={cn(
        "data-[orientation=horizontal]:hairline data-[orientation=vertical]:bg-border data-[orientation=vertical]:w-px data-[orientation=vertical]:self-stretch",
        className
      )}
      {...props}
    />
  );
}

export { Separator };
