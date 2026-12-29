import { type CSSProperties, type ReactNode, type Ref, useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Check, Settings } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellLabel,
  CellMedia,
  CellTitle,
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

interface ProfileProps {
  name: string;
  photoUrl?: string;
  onClick: () => void;
}

const ProfileAvatar = ({
  name,
  photoUrl,
  size,
}: Pick<ProfileProps, "name" | "photoUrl"> & { size: number }) => (
  <Avatar size={size}>
    {photoUrl && <AvatarImage src={photoUrl} alt="" />}
    <AvatarFallback seed={name}>
      {name.slice(0, 2).toUpperCase()}
    </AvatarFallback>
  </Avatar>
);

/**
 * Covers the status bar on phones. Swaps the page title for a small settings
 * button when the profile row has scrolled away.
 */
export const FloatingHeader = ({
  ref,
  title,
  name,
  photoUrl,
  collapsed,
  onClick,
}: ProfileProps & {
  ref: Ref<HTMLElement>;
  title: string;
  collapsed: boolean;
}) => (
  <section
    ref={ref}
    className="bg-background fixed left-0 top-0 z-20 flex w-full flex-col items-center justify-center pb-2 pt-[52px]"
  >
    <button
      type="button"
      aria-label={`${name}, open settings`}
      inert={!collapsed}
      className={cn(
        "bg-card flex items-center gap-2 rounded-full p-1 pe-2.5 transition-transform",
        !collapsed && "-translate-y-40"
      )}
      onClick={onClick}
    >
      <ProfileAvatar name={name} photoUrl={photoUrl} size={28} />
      <span className="text-footnote max-w-28 truncate font-medium">
        {name}
      </span>
      <Settings className="text-muted-foreground size-[18px]" />
    </button>
    <span
      className={cn(
        "text-callout absolute top-[58px] font-semibold transition-opacity",
        collapsed && "opacity-0"
      )}
    >
      {title}
    </span>
  </section>
);

export const ProfileRow = ({
  name,
  photoUrl,
  description,
  onClick,
}: ProfileProps & { description: string }) => (
  <Cell render={<button type="button" onClick={onClick} />}>
    <CellMedia variant="avatar-lg">
      {/* Banana can land here. See Onboarding/leave.ts */}
      <span data-lands="picture">
        <ProfileAvatar name={name} photoUrl={photoUrl} size={52} />
      </span>
    </CellMedia>
    <CellContent>
      <CellTitle className="font-semibold">{name}</CellTitle>
      <CellCaption>{description}</CellCaption>
    </CellContent>
    <CellChevron />
  </Cell>
);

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
  <div ref={ref} className="px-(--page-x) pb-3 pt-1">
    <Tabs value={value}>
      <TabsList aria-label="View">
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
  <Section aria-busy={loading}>
    <SectionHeader variant="title">{title}</SectionHeader>
    <SectionContent>
      {loading ? (
        <>
          <BalanceRowSkeleton />
          <BalanceRowSkeleton />
        </>
      ) : children.length > 0 ? (
        children
      ) : (
        <p className="text-callout text-muted-foreground starting:opacity-0 grid min-h-16 place-items-center p-4 text-center transition-opacity duration-300">
          {empty}
        </p>
      )}
    </SectionContent>
  </Section>
);
