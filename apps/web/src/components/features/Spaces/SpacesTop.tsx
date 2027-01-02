import {
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { LayoutGrid } from "lucide-react";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { scrollToTop } from "@repo/ui/telegram";
import useIsMobile from "@/hooks/useIsMobile";
import { formatCurrencyWithCode } from "@/utils/financial";
import WrappedStory, { useWrappedStory } from "../Wrapped/WrappedStory";
import AllGroupsDrawer from "./AllGroupsDrawer";
import { ringWidth, shortAmount } from "./amounts";
import { setPointerTarget } from "./cardPointer";
import { wantsCalm } from "./CardShape";
import { getDeck, ME, onDeck } from "./deck";
import SpacePicture from "./SpacePicture";
import {
  BAR,
  foldRange,
  getSlim,
  getPicturesSlot,
  getSlot,
  getTie,
  PICTURES,
  onSlim,
  setOpenGroups,
  showAllGroups,
} from "./topBar";
import usePicturesUp, { ROW_START } from "./usePicturesUp";
import useStripReturn, { middleOf } from "./useStripReturn";
import useSpaces, { type Space } from "./useSpaces";

/** The page below the tabs, so that they end up right under the card as a bar. */
export const TABS_AREA = {
  mobile: "h-[calc(100vh-156px)]",
  pictures: "h-[calc(100vh-164px)]",
  slot: "h-[calc(100vh-144px)]",
  desktop: "h-[calc(100vh-60px)]",
};

/** Over this many pixels the strip fades out before the All button. */
const FADE = 44;

/** What only the big pictures have, gone early on their way up. */
const GOES = "calc(1 - 3 * var(--up, 0))";

/** Where the strip was, for the next page that shows it. */
let stripLeft = 0;

const SpaceLink = ({
  space: { chatId, name, group },
  currency,
  isHere,
  stays = false,
  className,
  children,
}: {
  space: Space;
  currency: string;
  isHere: boolean;
  /** Does not go back to the top of the page. */
  stays?: boolean;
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
    "data-space": chatId ?? ME,
    // Your page's address is also the start of each group's.
    activeOptions: { exact: true, includeSearch: false },
    className,
    // Like tabs: Back does not go through each group you looked at.
    replace: true,
    search: { title: "" },
    onClick: (event: React.MouseEvent<HTMLAnchorElement>) => {
      hapticFeedback.selectionChanged.ifAvailable();
      if (isHere) event.preventDefault();
      if (!stays) scrollToTop(event.currentTarget);
    },
    children,
  };
  return chatId === undefined ? (
    <Link to="/chat" {...shared} />
  ) : (
    <Link to="/chat/$chatId" params={{ chatId: String(chatId) }} {...shared} />
  );
};

/** Where the pictures beside the bar were, for the next page. */
let rowLeft = 0;

/** Where the first picture is, once the bar is only a picture itself. */
const startOf = (strip: HTMLElement) =>
  parseFloat(getComputedStyle(strip).scrollPaddingLeft) || 0;

/**
 * The other groups, beside the bar. They push its end away as they scroll, so
 * that they have nearly the whole row, and only then go on behind its picture.
 * The bar is below its empty start, so that a swipe can begin there as well.
 */
const RowStrip = ({
  spaces,
  currency,
  chatId,
  top,
  navRef: ref,
}: {
  spaces: Space[];
  currency: string;
  chatId?: number;
  top: number;
  navRef: RefObject<HTMLElement | null>;
}) => {
  const inSlot = getPicturesSlot();
  useStripReturn(ref, !inSlot);
  const range = foldRange(innerWidth);
  const isWhole = !range;
  /** With only a few of them, there is nothing to scroll to. */
  const isLong = inSlot
    ? (spaces.length + 0.5) * PICTURES > innerWidth - 2 * inSlot.left
    : spaces.length * 50 + 12 > innerWidth - 16 - (isWhole ? 0 : BAR + range);

  const onClick = (event: React.MouseEvent<HTMLElement>) => {
    const strip = event.currentTarget;
    const { clientX, clientY, detail, target } = event;
    if (inSlot && target instanceof Element && target.closest("[data-here]")) {
      hapticFeedback.impactOccurred.ifAvailable("light");
      event.preventDefault();
      event.stopPropagation();
      return showAllGroups();
    }
    if (isWhole) return;
    const isOnBar =
      (target instanceof Element && target.closest("[data-slot=row-start]")) ||
      // A picture that is behind the bar's own can't be seen.
      clientX < strip.getBoundingClientRect().left + startOf(strip) - 8;
    // Not a key on a picture.
    if (!detail || !isOnBar) return;
    event.preventDefault();
    event.stopPropagation();
    if (strip.scrollLeft)
      return strip.scrollTo({
        left: 0,
        behavior: wantsCalm() ? "auto" : "smooth",
      });
    document
      .elementsFromPoint(clientX, clientY)
      .find((element) => !strip.contains(element))
      ?.closest<HTMLElement>("a, button")
      ?.click();
  };

  // The bar never stays half open.
  useEffect(() => {
    const strip = ref.current;
    if (!strip) return;
    const controller = new AbortController();
    const options = { passive: true, signal: controller.signal };
    let timer: ReturnType<typeof setTimeout>;
    let isHeld = false;
    /** Where it last came to rest. */
    let from = 0;
    const settle = () => {
      const left = strip.scrollLeft;
      const range = foldRange(innerWidth);
      const moved = left - from;
      from = left;
      if (left <= 0 || left >= range) return;
      // A short swipe is enough, either way.
      const isClosing = Math.abs(moved) > 16 ? moved > 0 : left > range / 2;
      from = isClosing ? range : 0;
      strip.scrollTo({
        left: from,
        behavior: wantsCalm() ? "auto" : "smooth",
      });
    };
    const wait = () => {
      clearTimeout(timer);
      if (!isHeld) timer = setTimeout(settle, 90);
    };
    const onTouch = ({ touches }: TouchEvent) => {
      isHeld = [...touches].some((one) => strip.contains(one.target as Node));
      if (isHeld) clearTimeout(timer);
      else wait();
    };
    for (const type of ["touchstart", "touchend", "touchcancel"] as const)
      strip.addEventListener(type, onTouch, options);
    strip.addEventListener("scroll", wait, options);
    // Nor does it stay closed when the page goes back to the whole card.
    let wasSlim = getSlim() === 1;
    const stop = onSlim(() => {
      const isSlim = getSlim() === 1;
      if (wasSlim && !isSlim && strip.scrollLeft && !getPicturesSlot())
        strip.scrollTo({ left: 0, behavior: wantsCalm() ? "auto" : "smooth" });
      wasSlim = isSlim;
    });
    return () => {
      clearTimeout(timer);
      controller.abort();
      stop();
    };
  }, []);

  // The bar of the group you picked opens from where the last one was.
  useLayoutEffect(() => {
    if (ref.current) ref.current.scrollLeft = rowLeft;
  }, []);
  useEffect(() => {
    // See `usePicturesUp`.
    if (getPicturesSlot()) return;
    ref.current?.scrollTo({
      left: 0,
      behavior: wantsCalm() ? "auto" : "smooth",
    });
  }, [chatId, spaces.length, ref]);

  return (
    // In the page and not fixed, so that the page still scrolls from here.
    <div
      data-slot="row-strip"
      className={cn("group/row sticky h-0 flex-none", inSlot ? "z-22" : "z-10")}
      style={{
        top: inSlot?.top ?? top,
        marginInline: inSlot?.left,
        opacity: inSlot ? undefined : "calc(3 * var(--slim, 0) - 2)",
        // Right behind the edge of the bar, as that gets narrower.
        translate: inSlot
          ? undefined
          : isWhole
            ? "0 calc(20px * (1 - var(--slim, 0)))"
            : "calc(var(--less, 0px) * (1 - var(--slim, 0)))",
      }}
    >
      {inSlot && getTie() !== "point" && (
        // Until then it goes up with the picture. See `usePicturesUp`.
        <span
          aria-hidden
          data-slot="ring-up"
          className="border-foreground pointer-events-none absolute -left-5 top-px size-10 rounded-full border-2 opacity-0"
        />
      )}
      <nav
        ref={ref}
        aria-label="Your other groups"
        onClickCapture={onClick}
        onScroll={(event) => {
          rowLeft = event.currentTarget.scrollLeft;
        }}
        className={cn(
          // Moved away while it is not needed. Without pointer events instead, an
          // iPhone would not scroll it, even from a picture that has them.
          "no-scrollbar flex h-12 -translate-y-[300px]",
          inSlot
            ? "group-data-up/row:translate-y-0"
            : "group-data-slim/row:translate-y-0",
          isWhole
            ? inSlot
              ? // The first and the last one are clear of it at the ends.
                "h-10.5 mask-[linear-gradient(to_right,transparent,black_18px,black_calc(100%-18px),transparent)] relative"
              : "scroll-pl-(--page-x) h-10"
            : "mask-[linear-gradient(to_right,transparent_calc(var(--page-x)+48px),black_calc(var(--page-x)+58px))] scroll-pl-[calc(var(--page-x)+56px)]",
          isLong ? "overflow-x-auto overscroll-x-contain" : "overflow-hidden"
        )}
      >
        {inSlot && getTie() !== "point" && (
          // Glides from one picture to the next.
          <span
            aria-hidden
            data-slot="row-ring"
            className="border-foreground pointer-events-none absolute -left-5 top-px size-10 rounded-full border-2"
          />
        )}
        <span
          aria-hidden
          data-slot="row-start"
          className="flex-none"
          style={{
            width: inSlot
              ? ROW_START
              : isWhole
                ? "calc(var(--page-x) - 12px)"
                : `calc(var(--page-x) + ${BAR + range}px)`,
          }}
        />
        <div
          className={cn(
            inSlot
              ? "flex flex-none items-center pr-3"
              : "flex flex-none items-center gap-2 pl-2 pr-3",
            isLong && !inSlot && "min-w-[calc(100%-var(--page-x)-48px)]"
          )}
        >
          {spaces.map((space) => (
            <SpaceLink
              key={space.chatId ?? "me"}
              space={space}
              currency={currency}
              isHere={space.chatId === chatId}
              stays
              className="flex-none rounded-full p-1 active:opacity-70"
            >
              <SpacePicture
                name={space.fullName ?? space.name}
                photoUrl={space.photoUrl}
                size={34}
              />
            </SpaceLink>
          ))}
        </div>
      </nav>
    </div>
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
  const isMobile = useIsMobile();
  const wrapped = useWrappedStory();
  const [showsAll, setShowsAll] = useState(false);
  useLayoutEffect(() => {
    setOpenGroups(() => setShowsAll(true));
    return () => setOpenGroups(null);
  }, []);
  const stripRef = useRef<HTMLElement>(null);
  useStripReturn(stripRef);
  const rowRef = useRef<HTMLElement>(null);
  const bigTarget = useRef<{ x: number; seen: number }>(undefined);
  const markRef = useRef<HTMLDivElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLSpanElement>(null);
  /** Where the strip was when the swipe began. */
  const swipeLeft = useRef<number | null>(null);
  /** The one whose card is in the middle. Its page opens a bit later. */
  const [near, setNear] = useState(chatId ?? ME);

  // * Who is in it ================================================================================
  const { spaces, groups, currency, isPending } = useSpaces(chatId, title);
  const here = spaces.find((space) => space.chatId === chatId);
  const biggest = Math.max(0, ...groups.map(({ net }) => Math.abs(net)));

  // * Keeping the current one in view =============================================================
  const followStrip = () => {
    const strip = stripRef.current;
    if (!strip) return;
    // Gone at the end, so that the last picture shows in full.
    const rest = strip.scrollWidth - strip.clientWidth - strip.scrollLeft;
    const fade = Math.max(0, Math.min(FADE, rest));
    strip.style.setProperty("--fade", `${fade}px`);

    // The card below points at the current one, while that can be seen.
    const at = (space: number) => {
      const picture = strip.querySelector<HTMLElement>(
        `[data-space="${space}"]`
      );
      if (!picture) return;
      const x = picture.offsetLeft + picture.offsetWidth / 2 - strip.scrollLeft;
      const room = Math.min(x - 24, strip.clientWidth - FADE / 2 - x);
      return { x, seen: Math.max(0, Math.min(1, room / 16)) };
    };
    const { between } = getDeck(chatId ?? ME);
    const here = at(between?.spaces[0] ?? chatId ?? ME);
    const next = at(between?.spaces[1] ?? chatId ?? ME);
    if (!here || !next) return;
    const part = between?.part ?? 0;
    const target = {
      x: strip.getBoundingClientRect().left + here.x + (next.x - here.x) * part,
      seen: here.seen + (next.seen - here.seen) * part,
    };
    bigTarget.current = target;
    if (getPicturesSlot()) redraw.current?.();
    else setPointerTarget(target);
  };
  /** Brings the next picture to the middle while its card is swiped in. */
  const followDeck = () => {
    const strip = stripRef.current;
    const { between, offset } = getDeck(chatId ?? ME);
    setNear(between?.spaces[between.part < 0.5 ? 0 : 1] ?? chatId ?? ME);
    if (!strip || !between || !offset) {
      swipeLeft.current = null;
      return followStrip();
    }
    swipeLeft.current ??= strip.scrollLeft;
    const leftFor = (space?: number) => {
      const own = swipeLeft.current ?? 0;
      const picture = strip.querySelector<HTMLElement>(
        `[data-space="${space}"]`
      );
      if (!picture || space === (chatId ?? ME)) return own;
      return middleOf(strip, picture);
    };
    const [left, right] = between.spaces.map(leftFor);
    strip.scrollLeft = left + (right - left) * between.part;
    stripLeft = strip.scrollLeft;
    followStrip();
  };
  const order = spaces.map((space) => space.chatId).join();
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip) return;
    strip.scrollLeft = stripLeft;
    swipeLeft.current = null;
    const here = strip.querySelector<HTMLElement>("[data-here]");
    // It opened while the card is already on its way to the next one.
    if (here && getDeck(chatId ?? ME).offset) {
      swipeLeft.current = middleOf(strip, here);
      return followDeck();
    }
    if (here)
      strip.scrollTo?.({
        left: middleOf(strip, here),
        behavior: "smooth",
      });
    followStrip();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chatId, order, wrapped?.isNew]);
  // Before the card of a new page moves, or this would follow the last page.
  useLayoutEffect(() => {
    addEventListener("resize", followStrip);
    const stop = onDeck(followDeck);
    return () => {
      removeEventListener("resize", followStrip);
      stop();
    };
  });

  const redraw = usePicturesUp({
    chatId,
    ids: spaces.map((space) => space.chatId ?? ME),
    markRef,
    boxRef,
    stripRef,
    rowRef,
    titleRef,
    getTarget: () => bigTarget.current,
  });

  // * The light behind the bar ===================================================================
  // It begins behind the title, so each of the two shows its half of it.
  const glow = here && (
    <span
      key={here.chatId ?? ME}
      className="mask-[linear-gradient(transparent,black_60%,transparent)] starting:opacity-0 grid h-24 place-items-center overflow-hidden opacity-25 transition-opacity duration-500 dark:opacity-35"
    >
      <span className="block scale-x-[7.5] scale-y-[2] blur-sm saturate-150">
        <SpacePicture
          name={here.fullName ?? here.name}
          photoUrl={here.photoUrl}
          size={64}
        />
      </span>
    </span>
  );

  const story = wrapped && (
    <span
      key="wrapped"
      className="flex-none"
      // Another picture goes past it.
      style={{ opacity: "calc(1 - 9 * var(--up, 0))" }}
    >
      <WrappedStory {...wrapped} />
    </span>
  );

  return (
    <>
      <RowStrip
        spaces={
          getPicturesSlot()
            ? spaces
            : spaces.filter((space) => space.chatId !== chatId)
        }
        currency={currency}
        chatId={chatId}
        navRef={rowRef}
        top={isMobile ? 100 : 4}
      />
      {isMobile && (
        // Covers the status bar.
        <div className="bg-background text-callout fixed inset-x-0 top-0 isolate z-20 h-24 pt-[58px] text-center font-semibold">
          <div
            aria-hidden
            data-slot="strip-light"
            className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-12 overflow-hidden opacity-0 will-change-[opacity]"
          >
            {glow}
          </div>
          <span
            ref={titleRef}
            data-slot="top-title"
            style={
              getSlot()
                ? { opacity: "calc(1 - 3 * var(--slim, 0))" }
                : undefined
            }
          >
            {chatId === undefined ? "🙂 You" : "👥 Group"}
          </span>
        </div>
      )}
      <div
        data-slot="bar-light"
        aria-hidden
        className={cn(
          "pointer-events-none fixed inset-x-0",
          getPicturesSlot() ? "h-17" : getSlot() ? "h-12" : "h-[60px]",
          isMobile ? "top-24" : "top-0"
        )}
      >
        {getPicturesSlot() && (
          // The light behind the card fades out below the header.
          <div className="from-background bg-linear-to-b absolute inset-x-0 top-0 h-14" />
        )}
        {/* Shows once the sheet is near, and ends in the sheet's own colour. */}
        <div
          data-slot="strip-light"
          className="to-card from-background bg-linear-to-b pointer-events-none absolute inset-0 overflow-hidden opacity-0 will-change-[opacity]"
        >
          {glow && <div className="absolute inset-x-0 -top-12">{glow}</div>}
        </div>
      </div>

      <div ref={markRef} className="flex-none" />
      <div
        ref={boxRef}
        data-tour="groups"
        className={cn(
          "relative flex items-start",
          isMobile ? "pt-1" : "pt-3",
          // Its pictures go up from here. See `usePicturesUp`.
          getPicturesSlot() && "z-22 sticky top-24"
        )}
      >
        <nav
          ref={stripRef}
          aria-label="You and your groups"
          onScroll={() => {
            stripLeft = stripRef.current?.scrollLeft ?? 0;
            followStrip();
          }}
          className={cn(
            "no-scrollbar relative -mr-3 flex min-w-0 flex-1 gap-0.5 overflow-x-auto pb-3 pl-2.5 pr-3 [mask-image:linear-gradient(to_right,transparent_var(--from,0px),black_calc(var(--from,0px)+18px*var(--edge,0)),black_calc(100%-var(--to,0px)-var(--fade,0px)*(1-var(--edge,0))-18px*var(--edge,0)),transparent_calc(100%-var(--to,0px)))]",
            // Room to go up, as what scrolls also cuts off what is above it.
            getPicturesSlot() && "-mt-16 pt-16"
          )}
        >
          {spaces.flatMap((space, index) => {
            const isHere = space.chatId === chatId;
            const isNear = (space.chatId ?? ME) === near;
            const net = space.group?.net ?? 0;
            const badge = shortAmount(net);
            const color = net < 0 ? "var(--destructive)" : "var(--success)";
            const link = (
              <SpaceLink
                key={space.chatId ?? "me"}
                space={space}
                currency={currency}
                isHere={isHere}
                className="flex w-[74px] flex-none origin-[37px_35px] flex-col items-center gap-1.5 pb-1 pt-1.5"
              >
                <span
                  className={cn(
                    "relative transition-transform duration-300",
                    !isNear && "scale-[.86]"
                  )}
                >
                  <span
                    // Banana can land here. See Onboarding/leave.ts
                    data-lands={index === 0 ? "picture" : undefined}
                    className="relative block rounded-full p-[3px]"
                  >
                    {badge && (
                      <span
                        className="absolute inset-0 rounded-full"
                        style={{
                          boxShadow: `0 0 0 ${ringWidth(net, biggest)}px ${color}`,
                          opacity: GOES,
                        }}
                      />
                    )}
                    <SpacePicture
                      name={space.fullName ?? space.name}
                      photoUrl={space.photoUrl}
                      size={52}
                    />
                  </span>
                  {badge && (
                    <span
                      className="ring-background absolute bottom-[-5px] left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-1.5 text-[13px] font-bold tabular-nums leading-[17px] text-white ring-2"
                      // White on the plain green is hard to read.
                      style={{
                        background: `color-mix(in oklab, ${color}, black 14%)`,
                        opacity: GOES,
                      }}
                    >
                      {badge}
                    </span>
                  )}
                </span>
                <span
                  className={cn(
                    "text-caption max-w-full truncate px-0.5",
                    isNear
                      ? "text-foreground font-semibold"
                      : "text-muted-foreground"
                  )}
                  style={{ opacity: GOES }}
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
            style={{ opacity: GOES }}
          >
            <span className="scale-[.86] p-[3px]">
              <span className="bg-card text-primary grid size-[52px] place-items-center rounded-full">
                <LayoutGrid className="size-6" />
              </span>
            </span>
            <span className="text-caption text-muted-foreground">All</span>
          </button>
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
