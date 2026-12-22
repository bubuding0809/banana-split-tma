import type { ComponentProps } from "react";
import { avatarColor } from "@repo/ui/components/avatar";
import { cn } from "@repo/ui/lib/utils";

const tones = {
  destructive: "bg-destructive",
  muted: "bg-muted",
  primary: "bg-primary",
  success: "bg-success",
};

type SplitBarSegment = { value: number } & (
  | { tone: keyof typeof tones; seed?: never }
  /** Colors the part like the avatar with the same seed. */
  | { seed: string; tone?: never }
);

/** Shows parts of a whole. A tiny part stays visible. */
function SplitBar({
  className,
  segments,
  "aria-label": label,
  ...props
}: Omit<ComponentProps<"div">, "children"> & {
  segments: readonly SplitBarSegment[];
  "aria-label": string;
}) {
  const total = segments.reduce(
    (sum, { value }) => sum + Math.max(0, value),
    0
  );
  const visible = segments.filter(({ value }) => value > 0);
  return (
    <div
      data-slot="split-bar"
      role="img"
      aria-label={label}
      className={cn("flex h-2 w-full gap-[3px]", className)}
      {...props}
    >
      {total === 0 ? (
        <span className="bg-muted flex-1 rounded-full" />
      ) : (
        visible.map(({ value, tone, seed }, index) => (
          <span
            key={index}
            data-slot="split-bar-segment"
            className={cn(
              "min-w-1.5 basis-0 rounded-full",
              tone ? tones[tone] : cn("bg-linear-to-b", avatarColor(seed ?? ""))
            )}
            // Percentages: flex-grow values that sum below 1 leave a gap.
            style={{ flexGrow: (value / total) * 100 }}
          />
        ))
      )}
    </div>
  );
}

export { SplitBar, type SplitBarSegment };
