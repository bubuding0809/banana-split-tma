import { Tabs as TabsPrimitive } from "@base-ui/react/tabs";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

function Tabs({ className, ...props }: PartProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root data-slot="tabs" className={cn(className)} {...props} />
  );
}

const androidLens =
  "android:[--lens:color-mix(in_srgb,var(--primary)_12%,transparent)]";

/** Telegram's pill-shaped segmented control. */
function TabsList({
  className,
  children,
  variant = "glass",
  ...props
}: PartProps<typeof TabsPrimitive.List> & {
  /**
   * `muted` is for tabs on a card, where white glass would not show. `solid`
   * is for tabs that stick over scrolling rows.
   */
  variant?: "glass" | "muted" | "solid";
}) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "group/tabs text-foreground relative isolate flex h-10 rounded-full p-[3px]",
        {
          glass: `glass ${androidLens}`,
          muted: "bg-muted [--lens:var(--card)]",
          solid: `glass-popover ${androidLens}`,
        }[variant],
        className
      )}
      {...props}
    >
      {children}
      <TabsPrimitive.Indicator
        data-slot="tabs-indicator"
        className="bg-lens ease-press -z-1 w-(--active-tab-width) translate-x-(--active-tab-left) duration-473 android:group-active/tabs:scale-100 absolute left-0 top-[3px] h-[34px] rounded-full transition-[translate,width,scale] group-active/tabs:scale-x-[1.03] group-active/tabs:scale-y-110"
      />
    </TabsPrimitive.List>
  );
}

function TabsTrigger({
  className,
  ...props
}: PartProps<typeof TabsPrimitive.Tab>) {
  return (
    <TabsPrimitive.Tab
      data-slot="tabs-trigger"
      className={cn(
        "android:data-active:text-section-label text-callout focus-visible:ring-primary/60 data-disabled:opacity-40 relative h-[34px] min-w-0 flex-auto cursor-pointer select-none whitespace-nowrap rounded-full px-3 text-center font-medium outline-none [-webkit-tap-highlight-color:transparent] before:absolute before:-inset-y-[5px] before:inset-x-0 focus-visible:ring-[3px]",
        className
      )}
      {...props}
    />
  );
}

function TabsContent({
  className,
  ...props
}: PartProps<typeof TabsPrimitive.Panel>) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}

export { Tabs, TabsContent, TabsList, TabsTrigger };
