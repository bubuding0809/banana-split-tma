import type { ReactNode, Ref } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Settings } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import {
  Cell,
  CellAside,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Empty, EmptyDescription, EmptyTitle } from "@repo/ui/components/empty";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { cn } from "@repo/ui/lib/utils";
import SittingBanana from "../Settings/SittingBanana";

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
      <ProfileAvatar name={name} photoUrl={photoUrl} size={52} />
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
  <div ref={ref} className="px-4 pb-3 pt-1">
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

/** A person, and on the right what is between them and the user. */
export const BalanceRow = ({
  avatar,
  name,
  note,
  direction,
  children,
  onClick,
}: {
  avatar: ReactNode;
  name: string;
  note?: string;
  direction: "owe" | "owed";
  children: ReactNode;
  onClick: () => void;
}) => (
  <Cell
    render={
      <button
        type="button"
        onClick={() => {
          hapticFeedback.selectionChanged.ifAvailable();
          onClick();
        }}
      />
    }
  >
    <CellMedia variant="avatar" className="self-center">
      {avatar}
    </CellMedia>
    <CellContent>
      <CellTitle className="font-medium">
        {/* The heading and the color say it to everyone else. */}
        {direction === "owe" && <span className="sr-only">You owe </span>}
        {name}
        {direction === "owed" && <span className="sr-only"> owes you</span>}
      </CellTitle>
      {note && <CellCaption className="truncate">{note}</CellCaption>}
    </CellContent>
    <CellAside>{children}</CellAside>
    <CellChevron />
  </Cell>
);

const BalanceRowSkeleton = () => (
  <Cell aria-hidden>
    <CellMedia variant="avatar">
      <Skeleton className="size-10 rounded-full" />
    </CellMedia>
    <CellContent>
      <Skeleton className="h-4 w-28" />
    </CellContent>
    <CellAside>
      <Skeleton className="h-4 w-20" />
    </CellAside>
  </Cell>
);

/** The people the user owes, then the people who owe them. */
export const BalanceSections = ({
  loading,
  failed,
  owe,
  owed,
}: {
  loading: boolean;
  failed: boolean;
  owe: ReactNode[];
  owed: ReactNode[];
}) => {
  if (failed)
    return (
      <Section>
        <SectionContent>
          <p className="text-callout text-muted-foreground p-4 text-center">
            Failed to load balances. Please try again later.
          </p>
        </SectionContent>
      </Section>
    );
  if (loading)
    return (
      <Section aria-busy>
        <SectionHeader variant="title">
          <Skeleton className="my-[3px] h-4 w-20" />
        </SectionHeader>
        <SectionContent>
          <BalanceRowSkeleton />
          <BalanceRowSkeleton />
        </SectionContent>
      </Section>
    );
  if (owe.length === 0 && owed.length === 0)
    return (
      <Empty>
        <SittingBanana className="mb-3" />
        <EmptyTitle>All settled up</EmptyTitle>
        <EmptyDescription>
          You don’t owe anyone, and no one owes you.
        </EmptyDescription>
      </Empty>
    );
  return [
    { title: "You owe", rows: owe },
    { title: "Owed to you", rows: owed },
  ].map(
    ({ title, rows }) =>
      rows.length > 0 && (
        <Section key={title}>
          <SectionHeader variant="title">{title}</SectionHeader>
          <SectionContent>{rows}</SectionContent>
        </Section>
      )
  );
};
