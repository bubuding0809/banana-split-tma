import type { ComponentProps, CSSProperties } from "react";
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar";
import { cva } from "class-variance-authority";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const COLORS = [
  "from-[#f8c55f] to-[#eca23d]",
  "from-[#86e287] to-[#65c067]",
  "from-[#b691f5] to-[#8f63e0]",
  "from-[#5ca8f8] to-[#3c82f1]",
  "from-[#7fcbf8] to-[#5aa8dc]",
  "from-[#f48fb1] to-[#e0558a]",
  "from-[#f0806f] to-[#e55646]",
] as const;

/** Stable color for a person, so the same id looks the same everywhere. */
const avatarColor = (seed: string) => {
  let hash = 0;
  for (const char of seed)
    hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return COLORS[hash % COLORS.length] ?? COLORS[0];
};

const avatarVariants = cva(
  "relative inline-flex size-(--avatar-size) flex-none overflow-hidden rounded-full align-middle select-none"
);

function Avatar({
  className,
  size = 40,
  style,
  ...props
}: Omit<PartProps<typeof AvatarPrimitive.Root>, "style"> & {
  style?: CSSProperties;
  size?: number;
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      className={cn(avatarVariants(), className)}
      style={{ "--avatar-size": `${size}px`, ...style } as CSSProperties}
      {...props}
    />
  );
}

function AvatarImage({
  className,
  ...props
}: PartProps<typeof AvatarPrimitive.Image>) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("size-full object-cover", className)}
      {...props}
    />
  );
}

function AvatarFallback({
  className,
  seed = "",
  ...props
}: PartProps<typeof AvatarPrimitive.Fallback> & {
  /** Picks the color. Use the person's id, not their name. */
  seed?: string;
}) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "bg-linear-to-b grid size-full place-items-center text-[calc(var(--avatar-size)*0.42)] font-semibold leading-none text-white",
        avatarColor(seed),
        className
      )}
      {...props}
    />
  );
}

/** Holds an `Avatar` and an `AvatarBadge`. The avatar itself clips. */
function AvatarFrame({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-frame"
      className={cn("relative inline-flex flex-none", className)}
      {...props}
    />
  );
}

/** A count or an icon on the top right corner. */
function AvatarBadge({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "bg-primary text-primary-foreground ring-card absolute -right-1.5 -top-1 grid h-5 min-w-5 place-items-center rounded-full px-1.5 text-[13px] font-medium tabular-nums leading-none ring-2 [&>svg]:size-3",
        className
      )}
      {...props}
    />
  );
}

function AvatarGroup({ className, ...props }: ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-group"
      className={cn(
        "[&>*]:ring-(--avatar-ring,var(--card)) inline-flex [&>*+*]:-ml-2 [&>*]:ring-2",
        className
      )}
      {...props}
    />
  );
}

function AvatarGroupCount({
  className,
  size = 30,
  style,
  ...props
}: ComponentProps<"span"> & { size?: number }) {
  return (
    <span
      data-slot="avatar-group-count"
      className={cn(
        "bg-muted text-foreground z-0 grid flex-none place-items-center rounded-full text-[12px] font-semibold leading-none",
        className
      )}
      style={{ width: size, height: size, ...style }}
      {...props}
    />
  );
}

export {
  Avatar,
  avatarColor,
  AvatarBadge,
  AvatarFallback,
  AvatarFrame,
  AvatarGroup,
  AvatarGroupCount,
  AvatarImage,
};
