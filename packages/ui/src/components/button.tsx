import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { usePressGrow } from "@repo/ui/hooks/use-press-grow";
import { Spinner } from "@repo/ui/components/spinner";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const buttonVariants = cva(
  "press-grow focus-visible:ring-primary/60 relative inline-flex flex-none cursor-pointer items-center justify-center gap-2 whitespace-nowrap outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-[3px] disabled:pointer-events-none disabled:opacity-40 data-disabled:pointer-events-none data-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:flex-none",
  {
    variants: {
      variant: {
        default:
          "bg-primary text-primary-foreground font-semibold shadow-[inset_0_0.5px_0.5px_rgb(255_255_255/0.4),inset_0_-0.5px_0.5px_rgb(255_255_255/0.3)] android:shadow-none",
        secondary: "bg-primary/15 text-primary font-semibold",
        destructive: "bg-destructive text-destructive-foreground font-semibold",
        "destructive-secondary":
          "bg-destructive/15 text-destructive font-semibold",
        success:
          "bg-[color-mix(in_srgb,var(--success)_78%,black)] text-white font-semibold",
        ghost: "text-primary",
        glass:
          "glass android:bg-card android:shadow-none android:backdrop-filter-none text-foreground font-medium",
      },
      size: {
        default:
          "text-body h-13 android:h-12 android:rounded-[24px] android:text-callout rounded-[26px] px-6",
        sm: "text-callout h-[34px] rounded-[17px] px-3.5 before:absolute before:inset-x-0 before:-inset-y-[5px]",
        toolbar: "text-body h-11 rounded-[22px] px-3",
        icon: "size-11 rounded-full",
        "icon-sm":
          "size-[34px] rounded-full before:absolute before:-inset-[5px]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

type ButtonProps = PartProps<typeof ButtonPrimitive> &
  VariantProps<typeof buttonVariants> & {
    /** Shows a spinner and blocks taps. Keep the label, it names the button. */
    loading?: boolean;
  };

/** For links, put `buttonVariants()` on the `<a>`, so it is announced as a link. */
function Button({
  className,
  variant,
  size,
  loading = false,
  disabled,
  children,
  onPointerDown,
  ...props
}: ButtonProps) {
  const grow = usePressGrow<HTMLElement>(
    onPointerDown as Parameters<typeof usePressGrow<HTMLElement>>[0]
  );
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size }), className)}
      onPointerDown={grow}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <Spinner aria-hidden className="size-5" />}
      {children}
    </ButtonPrimitive>
  );
}

export { Button, type ButtonProps, buttonVariants };
