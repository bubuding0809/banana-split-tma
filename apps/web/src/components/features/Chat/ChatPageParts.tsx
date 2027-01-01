import { type CSSProperties, type ReactNode, type Ref, useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Check } from "lucide-react";
import {
  Cell,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { cn } from "@repo/ui/lib/utils";
import BananaPeek from "../Moments/BananaPeek";
import PoofOver from "../Moments/PoofOver";
import { POOF_MS } from "../Moments/useSettledRows";

/** Parts shared by the group page and the personal page. */

export const ViewTabs = <Value extends string>({
  ref,
  value,
  tabs,
  onSelect,
}: {
  ref: Ref<HTMLDivElement>;
  value: Value;
  tabs: { value: Value; label: string }[];
  onSelect: (value: Value) => void;
}) => (
  <div ref={ref} className="px-(--page-x) pb-4 pt-1">
    <Tabs value={value}>
      <TabsList aria-label="View" variant="muted">
        {tabs.map((tab) => (
          // onClick, because tapping the current tab scrolls the page.
          <TabsTrigger
            key={tab.value}
            value={tab.value}
            className="flex-1"
            onClick={() => onSelect(tab.value)}
          >
            {tab.label}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  </div>
);

/** What a tab shows. It comes in from the side its tab is on. */
export const TabPane = ({
  side,
  children,
}: {
  side: "left" | "right";
  children: ReactNode;
}) => {
  // Only after a switch, not when the page opens.
  const [firstSide] = useState(side);
  const [hasSwitched, setHasSwitched] = useState(false);
  if (side !== firstSide && !hasSwitched) setHasSwitched(true);
  return (
    <div
      key={side}
      className={cn(
        "ease-ios h-full transition-[translate,opacity] duration-300",
        hasSwitched &&
          "starting:opacity-0 motion-reduce:starting:translate-none",
        hasSwitched &&
          (side === "left"
            ? "starting:-translate-x-10"
            : "starting:translate-x-10")
      )}
    >
      {children}
    </div>
  );
};

/**
 * What is open between two people. With `settled`, it ticks itself off and
 * goes up in smoke.
 */
export const BalanceRow = ({
  avatar,
  media = "avatar",
  label,
  settled = false,
  moved = false,
  moment = {},
  children,
  onClick,
}: {
  avatar: ReactNode;
  media?: "avatar" | "emoji";
  label: string;
  /** What the label says from then on. */
  settled?: string | false;
  /** It went to another group: no smoke, it just leaves. */
  moved?: boolean;
  /** How it moves with the rows around it. */
  moment?: { className?: string; style?: CSSProperties };
  children: ReactNode;
  onClick: () => void;
}) => {
  const [poofed, setPoofed] = useState(false);
  const ticked = !!settled && !moved;
  if (poofed && !settled) setPoofed(false);
  return (
    <Cell
      ref={(element: HTMLElement | null) => {
        // CSS cannot animate from a height it does not know.
        if (!settled && !moment.className)
          element?.style.setProperty(
            "--row-height",
            `${element.offsetHeight}px`
          );
      }}
      aria-disabled={!!settled || undefined}
      style={moment.style}
      className={cn(
        moment.className,
        moved &&
          "animate-moved motion-reduce:animate-settle-calm pointer-events-none overflow-hidden",
        ticked &&
          "animate-settle motion-reduce:animate-settle-calm pointer-events-none overflow-hidden",
        poofed && "animate-settle-poof only:animate-settle-poof-only"
      )}
      render={
        <button
          type="button"
          onClick={() => {
            if (settled) return;
            hapticFeedback.selectionChanged.ifAvailable();
            onClick();
          }}
        />
      }
    >
      <CellMedia variant={media}>
        <span className="relative h-fit">
          {avatar}
          {ticked && (
            <span className="bg-success ring-card motion-safe:animate-tick absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full text-white ring-2">
              <Check className="size-3" strokeWidth={3.5} />
            </span>
          )}
        </span>
      </CellMedia>
      <CellContent>
        <CellLabel
          role={settled ? "status" : undefined}
          className="text-muted-foreground"
        >
          {settled || label}
        </CellLabel>
        <span className={cn(ticked && "struck")}>{children}</span>
      </CellContent>
      {ticked ? (
        <>
          <BananaPeek name="dancing" stays className="bottom-0 right-4" />
          <PoofOver delay={POOF_MS} onPoof={() => setPoofed(true)} />
        </>
      ) : (
        !moved && <CellChevron />
      )}
    </Cell>
  );
};

const BalanceRowSkeleton = () => (
  <Cell aria-hidden>
    <CellMedia variant="avatar">
      <Skeleton className="size-10 rounded-full" />
    </CellMedia>
    <CellContent className="gap-1.5">
      <Skeleton className="h-3.5 w-28" />
      <Skeleton className="h-4 w-20" />
    </CellContent>
  </Cell>
);

export const BalanceSection = ({
  title,
  empty,
  loading,
  children,
}: {
  title: string;
  empty: string;
  loading: boolean;
  children: ReactNode[];
}) => (
  <Section aria-busy={loading} className="mb-8">
    <SectionHeader
      variant="title"
      className="pb-2 text-[20px] font-bold leading-6"
    >
      {title}
    </SectionHeader>
    {!loading && children.length === 0 ? (
      <p className="text-callout text-muted-foreground starting:opacity-0 px-4 transition-opacity duration-300">
        {empty}
      </p>
    ) : (
      <SectionContent>
        {loading ? (
          <>
            <BalanceRowSkeleton />
            <BalanceRowSkeleton />
          </>
        ) : (
          children
        )}
      </SectionContent>
    )}
  </Section>
);
