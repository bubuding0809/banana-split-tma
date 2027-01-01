import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { Link } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { LayoutGrid } from "lucide-react";
import { useInView } from "react-intersection-observer";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { scrollToTop } from "@repo/ui/telegram";
import useIsMobile from "@/hooks/useIsMobile";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { formatCurrencyWithCode } from "@/utils/financial";
import WrappedStory, { useWrappedStory } from "../Wrapped/WrappedStory";
import AllGroupsDrawer from "./AllGroupsDrawer";
import { ringWidth, shortAmount } from "./amounts";
import SpacePicture from "./SpacePicture";
import { isOpen, type MyGroup, useMyGroups } from "./useMyGroups";

/** With fewer groups that have open amounts, settled ones fill it up. */
const IN_STRIP = 10;

/** The page below the tabs, so that they end up right under the small strip. */
export const TABS_AREA = {
  mobile: "h-[calc(100vh-144px)]",
  desktop: "h-[calc(100vh-48px)]",
};

/** Over this many pixels the strip fades out before the All button. */
const FADE = 44;

/** Two ways to tell which group this is, to compare in the demo. */
const readIsCard = () =>
  (window as { bananaTop?: string }).bananaTop === "card";
const onTopChange = (listener: () => void) => {
  addEventListener("banana-top", listener);
  return () => removeEventListener("banana-top", listener);
};
export const useIsCard = () => useSyncExternalStore(onTopChange, readIsCard);

/** Where the strip was, for the next page that shows it. */
let stripLeft = 0;

interface Space {
  /** Yours has none. */
  chatId?: number;
  name: string;
  /** For the letters, when that is not the name below it. */
  fullName?: string;
  photoUrl?: string;
  group?: MyGroup;
}

const SpaceLink = ({
  space: { chatId, name, group },
  currency,
  isHere,
  className,
  children,
}: {
  space: Space;
  currency: string;
  isHere: boolean;
  className: string;
  children: ReactNode;
}) => {
  const amount = group && formatCurrencyWithCode(group.net, currency);
  const label =
    !group || shortAmount(group.net) === null
      ? name
      : `${name}, ${group.net < 0 ? "you owe" : "you get back"} ${amount}`;
  const shared = {
    "aria-label": label,
    "data-here": isHere || undefined,
    // Your page's address is also the start of each group's.
    activeOptions: { exact: true, includeSearch: false },
    className,
    // Like tabs: Back does not go through each group you looked at.
    replace: true,
    search: { title: "" },
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      hapticFeedback.selectionChanged.ifAvailable();
      if (isHere) event.preventDefault();
      scrollToTop(event.currentTarget);
    },
    children,
  };
  return chatId === undefined ? (
    <Link to="/chat" {...shared} />
  ) : (
    <Link to="/chat/$chatId" params={{ chatId: String(chatId) }} {...shared} />
  );
};

interface SpacesTopProps {
  /** The group this page is about. Left out on your own page. */
  chatId?: number;
  /** For when the list of groups does not have it. */
  title?: string;
}

/** You and your groups, as pictures to switch between. Shrinks on scroll. */
const SpacesTop = ({ chatId, title }: SpacesTopProps) => {
  const user = useSignal(initData.user);
  const isMobile = useIsMobile();
  const isCard = useIsCard();
  const { data, isPending } = useMyGroups();
  const wrapped = useWrappedStory();
  const [showsAll, setShowsAll] = useState(false);
  const stripRef = useRef<HTMLElement>(null);
  const pointerRef = useRef<HTMLSpanElement>(null);
  const { ref: sentinelRef, inView } = useInView({
    initialInView: true,
    // Telegram's buttons cover this much of the page.
    rootMargin: isMobile ? "-96px 0px 0px 0px" : "0px",
  });

  // * Who is in it ================================================================================
  const groups = data?.groups ?? [];
  const currency = data?.baseCurrency ?? "SGD";
  const openCount = groups.filter(isOpen).length;
  const biggest = Math.max(0, ...groups.map(({ net }) => Math.abs(net)));
  const shown = groups.filter(
    (group, index) =>
      index < Math.max(openCount, IN_STRIP) || group.chatId === chatId
  );
  const spaces: Space[] = [
    { name: "You", fullName: user?.firstName, photoUrl: user?.photoUrl },
    ...shown.map((group) => ({
      chatId: group.chatId,
      name: group.title,
      photoUrl: getChatPhotoUrl(group.chatId),
      group,
    })),
  ];
  if (chatId !== undefined && !spaces.some((space) => space.chatId === chatId))
    spaces.splice(1, 0, {
      chatId,
      name: title ?? "Group",
      photoUrl: getChatPhotoUrl(chatId),
    });

  // * Keeping the current one in view =============================================================
  const followStrip = () => {
    const strip = stripRef.current;
    if (!strip) return;
    // Gone at the end, so that the last picture shows in full.
    const rest = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
    const fade = Math.max(0, Math.min(FADE, rest));
    strip.style.setProperty("--fade", `${fade}px`);

    // The card below points at the current one, while that can be seen.
    const here = strip.querySelector<HTMLElement>("[data-here]");
    const pointer = pointerRef.current;
    if (!here || !pointer) return;
    const middle = here.offsetLeft + here.offsetWidth / 2 - strip.scrollLeft;
    pointer.style.left = `${middle - pointer.offsetWidth / 2}px`;
    pointer.hidden = middle < 24 || middle > strip.clientWidth - FADE / 2;
  };
  const order = spaces.map((space) => space.chatId).join();
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollLeft = stripLeft;
    const here = strip.querySelector<HTMLElement>("[data-here]");
    if (here)
      strip.scrollTo?.({
        left: here.offsetLeft + here.offsetWidth / 2 - strip.clientWidth / 2,
        behavior: "smooth",
      });
    followStrip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, order, wrapped?.isNew, isCard]);
  useEffect(() => {
    addEventListener("resize", followStrip);
    return () => removeEventListener("resize", followStrip);
  });

  const story = wrapped && <WrappedStory key="wrapped" {...wrapped} />;

  return (
    <>
      {isMobile && (
        // Covers the status bar.
        <div className="bg-background text-callout fixed inset-x-0 top-0 z-20 h-24 pt-[58px] text-center font-semibold">
          {chatId === undefined ? "🙂 You" : "👥 Group"}
        </div>
      )}
      <nav
        aria-label="You and your groups, small"
        inert={inView}
        className={cn(
          "bg-background no-scrollbar px-(--page-x) fixed inset-x-0 z-10 flex h-12 items-center gap-2 overflow-x-auto pb-2 transition-[translate,opacity] duration-200",
          isMobile ? "top-24" : "top-0 pt-2",
          inView && "-translate-y-full opacity-0"
        )}
      >
        {spaces.map((space) => {
          const isHere = space.chatId === chatId;
          return (
            <SpaceLink
              key={space.chatId ?? "me"}
              space={space}
              currency={currency}
              isHere={isHere}
              className={cn(
                "flex h-10 flex-none items-center gap-2 rounded-full p-1",
                isHere && "bg-card order-first pr-3"
              )}
            >
              <SpacePicture
                name={space.fullName ?? space.name}
                photoUrl={space.photoUrl}
                size={32}
              />
              {isHere && (
                <span className="text-callout max-w-40 truncate font-semibold">
                  {space.name}
                </span>
              )}
            </SpaceLink>
          );
        })}
      </nav>

      <div
        ref={sentinelRef}
        className={cn("relative flex items-start", isMobile ? "pt-1" : "pt-3")}
      >
        <nav
          ref={stripRef}
          aria-label="You and your groups"
          onScroll={() => {
            stripLeft = stripRef.current?.scrollLeft ?? 0;
            followStrip();
          }}
          className="no-scrollbar relative -mr-3 flex min-w-0 flex-1 gap-0.5 overflow-x-auto pb-3 pl-2.5 pr-3 [mask-image:linear-gradient(to_left,transparent,black_var(--fade,0px))]"
        >
          {spaces.flatMap((space, index) => {
            const isHere = space.chatId === chatId;
            const net = space.group?.net ?? 0;
            const badge = shortAmount(net);
            const color = net < 0 ? "var(--destructive)" : "var(--success)";
            const link = (
              <SpaceLink
                key={space.chatId ?? "me"}
                space={space}
                currency={currency}
                isHere={isHere}
                className={cn(
                  "relative flex w-[74px] flex-none flex-col items-center gap-1.5 pb-1 pt-1.5",
                  // A speech bubble that points at the name and total below.
                  isHere &&
                    !isCard &&
                    "bg-card after:bg-card rounded-[20px] after:absolute after:-bottom-[5px] after:left-1/2 after:size-3.5 after:-translate-x-1/2 after:rotate-45 after:rounded-[3px]"
                )}
              >
                <span
                  className={cn(
                    "relative transition-transform duration-300",
                    !isHere && "scale-[.86]"
                  )}
                >
                  <span
                    // Banana can land here. See Onboarding/leave.ts
                    data-lands={index === 0 ? "picture" : undefined}
                    className="block rounded-full p-[3px]"
                    style={
                      badge
                        ? {
                            boxShadow: `0 0 0 ${ringWidth(net, biggest)}px ${color}`,
                          }
                        : undefined
                    }
                  >
                    <SpacePicture
                      name={space.fullName ?? space.name}
                      photoUrl={space.photoUrl}
                      size={52}
                    />
                  </span>
                  {badge && (
                    <span
                      className={cn(
                        isHere && !isCard ? "ring-card" : "ring-background",
                        "absolute bottom-[-5px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-[13px] font-bold tabular-nums leading-[17px] text-white ring-2"
                      )}
                      // White on the plain green is hard to read.
                      style={{
                        background: `color-mix(in oklab, ${color}, black 14%)`,
                      }}
                    >
                      {badge}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-caption relative z-10 max-w-full truncate px-1",
                    isHere
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground"
                  )}
                >
                  {space.name}
                </span>
              </SpaceLink>
            );
            // A new one comes right after you, like a story. Then it goes last.
            const beforeStory = wrapped?.isNew ? 0 : spaces.length - 1;
            return index === beforeStory ? [link, story] : [link];
          })}
          {isPending &&
            [0, 1, 2].map((index) => (
              <span
                key={index}
                aria-hidden
                className="flex w-[74px] flex-none flex-col items-center gap-3 pt-2.5"
              >
                <Skeleton className="size-[50px] rounded-full" />
                <Skeleton className="h-3 w-12" />
              </span>
            ))}
        </nav>
        {groups.length > 0 && (
          <button
            type="button"
            aria-label="All groups"
            aria-haspopup="dialog"
            onClick={() => {
              hapticFeedback.impactOccurred.ifAvailable("light");
              setShowsAll(true);
            }}
            className="flex w-[72px] flex-none flex-col items-center gap-1.5 pt-1.5 active:opacity-70"
          >
            <span className="scale-[.86] p-[3px]">
              <span className="bg-card text-primary grid size-[52px] place-items-center rounded-full">
                <LayoutGrid className="size-6" />
              </span>
            </span>
            <span className="text-caption text-muted-foreground">All</span>
          </button>
        )}
        {isCard && (
          <span
            ref={pointerRef}
            aria-hidden
            className="bg-card absolute -bottom-[9px] size-4 rotate-45 rounded-[3px]"
          />
        )}
      </div>

      <AllGroupsDrawer
        open={showsAll}
        onOpenChange={setShowsAll}
        groups={groups}
        currency={currency}
      />
    </>
  );
};

export default SpacesTop;
