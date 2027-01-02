import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";
import { wantsCalm } from "../CardShape";
import { nudgeCard, saveKnowsSwipe } from "../swipeHint";
import { useMyGroups } from "../useMyGroups";
import { groupOf, isMe } from "./pages";
import { saveSeen } from "./seen";
import { endTour, setHint, type HintId } from "./tour";

interface Hint {
  id: HintId;
  words: string;
  /** It goes on by itself after this many ms. The others wait for a hand. */
  stays?: number;
  /** It goes on without it when it is not there, like in the other tab. */
  canMiss?: boolean;
}

/**
 * First what is new, and then where the things they know are, from the top of
 * the page down.
 */
const HINTS: Hint[] = [
  { id: "combine", words: "One debt per friend" },
  { id: "swipe", words: "Swipe for your groups" },
  { id: "snapshots", words: "Snapshots are here", stays: 2200 },
  { id: "settings", words: "And settings", stays: 2000 },
  { id: "simplify", words: "Simplify debts here", stays: 2400, canMiss: true },
  { id: "transactions", words: "Tap for transactions" },
  { id: "filters", words: "Filter them here", stays: 3500 },
];
const after = (hint: HintId | null) =>
  HINTS[HINTS.findIndex(({ id }) => id === hint) + 1]?.id;

/**
 * What it points at. Not in a card, a tab or a list that is only passing by,
 * nor in a page that is still behind Banana at the door.
 */
const find = (hint: HintId) =>
  [...document.querySelectorAll(`[data-tour="${hint}"]`)].find(
    (one) => !one.closest("[inert]")
  );

/** Whether the page of this address is there already. */
const isShown = (path: string) =>
  document
    .querySelector('[data-tour="groups"] [data-here]')
    ?.getAttribute("data-space") === (groupOf(path) ?? "0");

/** So that the page can come to rest before the first one. */
const REST = 700;
/** How long something can take to load before it goes on without it. */
const MISSED = 1200;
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

interface Place {
  x: number;
  y: number;
  tip: number;
  width: number;
}

/** Where the hint goes, if someone can see and touch what it points at. */
const placeOf = (hint: HintId, width: number): Place | null => {
  if (document.querySelector(DRAWER)) return null;
  const rect = find(hint)?.getBoundingClientRect();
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
 * One small hint that leads from your own page into a group and down that page,
 * and never back. Nothing is covered or blocked.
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
  const from = useRef(pathname);
  const isSaved = useRef(false);

  // The card's own small nudge would come in between.
  useEffect(saveKnowsSwipe, []);
  useEffect(() => {
    // Somewhere else it points at nothing.
    const isHere = isMe(pathname) || !!groupOf(pathname);
    setHint(isHere ? hint : null);
    return () => setHint(null);
  }, [hint, pathname]);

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
        setShown(
          (now) =>
            now ??
            (isMe(from.current) && find("combine")
              ? "combine"
              : isMe(from.current) || hasMore
                ? "swipe"
                : "snapshots")
        ),
      REST
    );
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      // Its drawer is open by then, so it glides on once that is closed.
      if ((target as Element).closest?.('[data-tour="combine"]'))
        timer = setTimeout(
          () => setShown((now) => (now === "combine" ? "swipe" : now)),
          REST
        );
    };
    let timer: ReturnType<typeof setTimeout>;
    document.addEventListener("click", onClick);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("click", onClick);
    };
  }, []);

  useEffect(() => {
    // Other pages are in between. It waits there.
    if (!isMe(pathname) && !groupOf(pathname)) return;
    const isNext = from.current !== pathname && !!groupOf(pathname);
    from.current = pathname;
    if (isNext)
      setShown((now) =>
        now === "combine" || now === "swipe" ? "snapshots" : now
      );
  }, [pathname]);

  // * Showing it ==================================================================================
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    const words = wordsRef.current;
    if (!hint || !bubble || !words) return;
    const start = place.current;
    let began = 0;
    let way: Place | null = null;
    let aimed: Place | null = null;
    let ticket = 0;
    /** In ms, and only while it can be seen. */
    let shownFor = 0;
    let last = 0;
    let missedFor = 0;
    const { stays = Infinity, canMiss = false } =
      HINTS.find(({ id }) => id === hint) ?? {};
    const goOn = () => {
      const next = after(hint);
      if (next) setShown(next);
      else setOver(true);
    };
    const follow = () => {
      ticket = requestAnimationFrame(follow);
      // The next page is not there yet.
      if ((isMe(pathname) || groupOf(pathname)) && !isShown(pathname)) return;
      const aim = isOver ? null : placeOf(hint, words.offsetWidth);
      // A page or a tab that still slides in would drag it along.
      const isSliding = !began && (aim?.x !== aimed?.x || aim?.y !== aimed?.y);
      aimed = aim;
      const to = isSliding ? null : aim;
      bubble.style.opacity = to ? "1" : "0";
      bubble.inert = !to;
      const time = performance.now();
      const passed = time - last;
      last = time;
      // Not the time that the app was away.
      const seen = Math.min(passed, 100);
      if (!to) {
        if (canMiss && !isOver && groupOf(pathname) && !find(hint))
          missedFor += seen;
        return missedFor > MISSED ? goOn() : undefined;
      }
      shownFor += seen;
      // They can also have gone there by themselves.
      const isThere =
        hint === "transactions" &&
        find(hint)?.getAttribute("aria-selected") === "true";
      if (isThere || shownFor > stays) return goOn();
      // Once it was there, it does not come by itself anymore.
      if (!isSaved.current) saveSeen();
      isSaved.current = true;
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
  }, [hint, isOver, pathname]);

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
          {HINTS.find(({ id }) => id === hint)?.words}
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
