import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";
import { wantsCalm } from "../CardShape";
import { nudgeCard, saveKnowsSwipe } from "../swipeHint";
import { useMyGroups } from "../useMyGroups";
import { endTour, setHint, type HintId } from "./tour";

/** The group beside the one that is open, or else the one before it. */
const neighbour = () => {
  const all = [
    ...document.querySelectorAll('[data-tour="groups"] [data-space]'),
  ].filter((one) => one.getAttribute("data-space") !== "0");
  const here = all.findIndex((one) => one.hasAttribute("data-here"));
  return all[here + 1] ?? all[here - 1];
};

const isInGroup = () =>
  document.querySelector(
    '[data-tour="groups"] [data-here]:not([data-space="0"])'
  );

/** Each one is right above the last, so the hint only ever goes up. */
const HINTS: Record<
  HintId,
  { words: string; find: () => Element | null | undefined }
> = {
  combine: {
    words: "One debt per friend",
    find: () => document.querySelector('[data-tour="combine"]'),
  },
  swipe: {
    words: "Swipe for your groups",
    find: () => document.querySelector('[data-tour="card"]'),
  },
  tap: { words: "Or just tap", find: neighbour },
};

/** So that the page can come to rest before the first one. */
const REST = 700;
/** How often the card moves a little by itself. */
const NUDGE = { wait: 900, every: 3200 };
const FADE = 200;
/** In ms, how fast it glides to the next place. Smaller is faster. */
const GLIDE = 130;
/** Telegram's own buttons and the title are above this. */
const TOP = 96;
/** Not the small note at the bottom, which is a dialog too. */
const DRAWER = '[role="dialog"]:not([data-slot="snackbar"])';
const EDGE = 12;
const GAP = 8;

const isMe = (path: string) => /\/chat\/?$/.test(path);
const groupOf = (path: string) => /\/chat\/(-\d+)\/?$/.exec(path)?.[1];

interface Place {
  x: number;
  y: number;
  tip: number;
  width: number;
}

/** Where the hint goes, if someone can see and touch what it points at. */
const placeOf = (hint: HintId, width: number): Place | null => {
  if (document.querySelector(DRAWER)) return null;
  const rect = HINTS[hint].find()?.getBoundingClientRect();
  if (!rect?.width || rect.top < TOP || rect.bottom > innerHeight) return null;
  const middle = Math.max(
    EDGE * 2,
    Math.min(rect.left + rect.width / 2, innerWidth - EDGE * 2)
  );
  const x = Math.max(
    EDGE,
    Math.min(middle - width / 2, innerWidth - EDGE - width)
  );
  return { x, y: rect.bottom + GAP, tip: middle - x, width };
};

/**
 * One small hint that leads from the page of your own into your groups, and
 * never back. Nothing is covered or blocked. It goes on once they did it.
 */
const HomeTour = () => {
  const { pathname } = useLocation();
  const { show } = useSnackbar();
  const { data, isPending: isLoading } = useMyGroups();
  const hasMore = (data?.groups.length ?? 0) > 1;
  // The same as the chip asks for, so it is known whether that will be there.
  const { isPending: isPlanning } = trpc.debtTransfer.getCombinePlan.useQuery({
    counterpartyUserId: undefined,
  });
  const isReady = !isLoading && !isPlanning;
  const [hint, setShown] = useState<HintId | null>(null);
  /** It fades before it is gone. */
  const [isOver, setOver] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const wordsRef = useRef<HTMLSpanElement>(null);
  /** Where it is on the screen, for the next one to start from. */
  const place = useRef<Place | null>(null);
  const didTap = useRef(false);
  const from = useRef(pathname);

  // The card's own small nudge would come in between.
  useEffect(saveKnowsSwipe, []);
  useEffect(() => {
    setHint(hint);
    return () => setHint(null);
  }, [hint]);

  useEffect(() => {
    if (!isOver) return;
    const timer = setTimeout(endTour, FADE);
    return () => clearTimeout(timer);
  }, [isOver]);

  // * What comes next =============================================================================
  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(
      () =>
        setShown((now) => now ?? (HINTS.combine.find() ? "combine" : "swipe")),
      REST
    );
    return () => clearTimeout(timer);
  }, [isReady]);

  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      const closest = (what: string) => (target as Element).closest?.(what);
      didTap.current = !!closest("[data-space]");
      // Its drawer is open by then, so it glides on once that is closed.
      if (closest('[data-tour="combine"]'))
        timer = setTimeout(
          () => setShown((now) => (now === "combine" ? "swipe" : now)),
          REST
        );
    };
    let timer: ReturnType<typeof setTimeout>;
    // Before the link opens the page.
    document.addEventListener("click", onClick, true);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  useEffect(() => {
    const before = from.current;
    const group = groupOf(pathname);
    // Other pages are in between. It waits there.
    if (before === pathname || !(group || isMe(pathname))) return;
    from.current = pathname;
    // They got into a group one way. The other way is the last thing to show.
    if (isMe(before) && group && (didTap.current || hasMore))
      setShown(didTap.current ? "swipe" : "tap");
    else setOver(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  // * Showing it ==================================================================================
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    const words = wordsRef.current;
    if (!hint || !bubble || !words) return;
    const start = place.current;
    let began = 0;
    let way: Place | null = null;
    let ticket = 0;
    const follow = () => {
      ticket = requestAnimationFrame(follow);
      // The pictures of the new page are not there yet.
      if (hint === "tap" && !way && !isInGroup()) return;
      const to = isOver ? null : placeOf(hint, words.offsetWidth);
      bubble.style.opacity = to ? "1" : "0";
      bubble.inert = !to;
      if (!to) return;
      // What is left of the way from the last place gets less and less.
      began ||= performance.now();
      way ??=
        start && !wantsCalm()
          ? {
              x: start.x - to.x,
              y: start.y - to.y,
              tip: start.tip - to.tip,
              width: start.width - to.width,
            }
          : { x: 0, y: 0, tip: 0, width: 0 };
      const late = (performance.now() - began) / GLIDE;
      const left = (1 + late) * Math.exp(-late);
      const now = {
        x: to.x + way.x * left,
        y: to.y + way.y * left,
        tip: to.tip + way.tip * left,
        width: to.width + way.width * left,
      };
      place.current = now;
      bubble.style.transform = `translate(${now.x}px, ${now.y}px)`;
      bubble.style.width = `${now.width}px`;
      bubble.style.setProperty("--tip", `${now.tip}px`);
    };
    follow();
    return () => cancelAnimationFrame(ticket);
  }, [hint, isOver]);

  useEffect(() => {
    if (hint !== "swipe" || wantsCalm()) return;
    const move = () => {
      if (placeOf("swipe", 0)) void (nudgeCard(0.2) || nudgeCard(-0.2));
    };
    const first = setTimeout(move, NUDGE.wait);
    const more = setInterval(move, NUDGE.every);
    return () => {
      clearTimeout(first);
      clearInterval(more);
    };
  }, [hint]);

  if (!hint) return null;
  return createPortal(
    <div
      ref={bubbleRef}
      role="status"
      className="text-callout/5 before:left-(--tip) pointer-events-none fixed left-0 top-0 z-10 h-9 rounded-[14px] bg-[rgb(44_44_46/0.92)] text-white opacity-0 shadow-lg transition-opacity duration-200 before:absolute before:-top-1 before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-[rgb(72_72_76/0.95)]"
    >
      <div className="relative h-full overflow-hidden rounded-[14px]">
        <span
          key={hint}
          ref={wordsRef}
          className="starting:opacity-0 absolute left-0 top-0 whitespace-nowrap py-2 pl-3.5 pr-9 transition-opacity duration-300"
        >
          {HINTS[hint].words}
        </span>
        <button
          type="button"
          aria-label="Hide hints"
          onClick={() => {
            setOver(true);
            show({ title: "Find it again in your settings" });
          }}
          className="pointer-events-auto absolute right-0 top-0 grid size-9 place-items-center text-white/55"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>,
    document.body
  );
};

export default HomeTour;
