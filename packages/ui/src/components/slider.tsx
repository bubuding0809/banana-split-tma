import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

/** Single thumb. The track is padded so the thumb never leaves the ends. */
function Slider({
  className,
  "aria-label": label,
  ...props
}: PartProps<typeof SliderPrimitive.Root<number>>) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn("data-disabled:opacity-40 w-full", className)}
      {...props}
    >
      <SliderPrimitive.Control
        data-slot="slider-control"
        className="flex h-11 touch-none items-center px-[19px]"
      >
        <SliderPrimitive.Track
          data-slot="slider-track"
          className="before:bg-muted relative h-1.5 w-full before:absolute before:inset-x-[-19px] before:inset-y-0 before:rounded-full"
        >
          <SliderPrimitive.Indicator
            data-slot="slider-range"
            className="bg-primary before:bg-primary before:absolute before:inset-y-0 before:left-[-19px] before:w-6 before:rounded-full"
          />
          <SliderPrimitive.Thumb
            data-slot="slider-thumb"
            aria-label={label}
            className="has-focus-visible:ring-primary/60 duration-250 has-focus-visible:ring-[3px] data-dragging:scale-125 h-6 w-[38px] rounded-full bg-white shadow-[0_0.5px_4px_rgb(0_0_0/0.12),0_6px_13px_rgb(0_0_0/0.12)] transition-[scale]"
          />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

export { Slider };
