import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { trpc } from "@/utils/trpc";
import { wantsCalm } from "../CardShape";
import { getDeck, ME } from "../deck";
import { nudgeCard, saveKnowsSwipe } from "../swipeHint";
import { useMyGroups } from "../useMyGroups";
import { groupOf, isMe } from "./pages";
import { saveSeen } from "./seen";
import { endTour, setHint, type HintId } from "./tour";

interface Hint {
  id: HintId;
  words: string;
  /** It goes on by itself after this many ms. */
  stays?: number;
  /** Only doing it is enough. For the others, seeing it is too. */
  needsHand?: boolean;
}

/**
 * First what is new, and then where the things they know are, from the top of
 * the page down.
 */
const HINTS: Hint[] = [
  { id: "combine", words: "One debt per friend" },
  { id: "swipe", words: "Swipe for your groups", needsHand: true },
  { id: "snapshots", words: "Snapshots are here", stays: 1800 },
  { id: "settings", words: "And settings", stays: 1600 },
  { id: "simplify", words: "Simplify debts here", stays: 1900 },
  { id: "transactions", words: "Tap for transactions", needsHand: true },
  { id: "filters", words: "Filter them here", stays: 2800 },
];
const IDS = HINTS.map(({ id }) => id);
const hintOf = (id: HintId | null) => HINTS.find((one) => one.id === id);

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
/** In ms. After this long, someone has read it. */
const READ = 600;
/** In ms, how long the next place can take to show up, like a list that loads. */
const PATIENCE = 500;
/** In ms. Another tab slides in, and the page scrolls up to it. */
const SLIDE = 350;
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
 * One small hint that leads from your own page into a group and down that page.
 * Nothing is covered or blocked, so people can also do things by themselves.
 * What they did is skipped, and it goes on from there.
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
  const [isOn, setOn] = useState(false);
  const [hint, setShown] = useState<HintId | null>(null);
  /** It fades before it is gone. */
  const [isOver, setOver] = useState(false);
  const bubbleRef = useRef<HTMLDivElement>(null);
  /** It keeps its words while it fades. */
  const [words, setWords] = useState("");
  const now = hintOf(hint)?.words;
  if (now && now !== words) setWords(now);
  const wordsRef = useRef<HTMLSpanElement>(null);
  /** Where it is on the screen, for the next one to start from. */
  const place = useRef<Place | null>(null);
  const isSaved = useRef(false);
  const lastPath = useRef(pathname);
  const done = useRef(new Set<HintId>());
  /** The last thing they did or saw. It goes on after that one. */
  const last = useRef<HintId | null>(null);
  /** For how many ms the current one could be seen. */
  const shownFor = useRef(0);
  /** For how many ms there is nothing to point at. It starts without a wait. */
  const lostFor = useRef(Infinity);
  /** In ms, until when the page still moves. */
  const movesUntil = useRef(0);

  // The card's own small nudge would come in between.
  useEffect(saveKnowsSwipe, []);
  useEffect(() => {
    // Somewhere else it points at nothing.
    const isHere = isMe(pathname) || !!groupOf(pathname);
    setHint(isHere && !isOver ? hint : null);
    return () => setHint(null);
  }, [hint, isOver, pathname]);

  useEffect(() => {
    if (!isOver) return;
    const timer = setTimeout(endTour, FADE);
    return () => clearTimeout(timer);
  }, [isOver]);

  // * What they did ===============================================================================
  const { finish, act } = useMemo(() => {
    const finish = (id: HintId) => {
      if (done.current.has(id)) return;
      done.current.add(id);
      last.current = id;
      lostFor.current = 0;
      // Without debts to combine there never was anything to see.
      if (IDS.every((one) => one === "combine" || done.current.has(one)))
        setOver(true);
      // Also away from one that it skips, to what comes after this.
      else setShown(null);
    };
    /** They went on, so a hint that they have read is in their way. */
    const act = (now: HintId | null) => {
      if (now && !hintOf(now)?.needsHand && shownFor.current > READ)
        finish(now);
    };
    return { finish, act };
  }, []);

  useEffect(() => {
    if (!isReady) return;
    const timer = setTimeout(() => {
      // In a group, it starts with what is there.
      if (groupOf(lastPath.current)) {
        done.current.add("combine");
        if (!hasMore) done.current.add("swipe");
      }
      setOn(true);
    }, REST);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      if (!(target instanceof Element) || bubbleRef.current?.contains(target))
        return;
      act(hint);
      const used = target.closest<HTMLElement>("[data-tour-use], [data-tour]");
      const id = IDS.find(
        (one) => one === (used?.dataset.tourUse ?? used?.dataset.tour)
      );
      if (id && !hintOf(id)?.needsHand) finish(id);
    };
    // The page is first, which asks what the hint was at.
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, [hint, act, finish]);

  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    act(hint);
    if (groupOf(pathname)) finish("swipe");
    if (/\/snapshots(\/|$)/.test(pathname)) finish("snapshots");
    if (/\/settings(\/|$)/.test(pathname)) finish("settings");
  }, [pathname, hint, act, finish]);

  // * Showing it ==================================================================================
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    const words = wordsRef.current;
    if (!isOn || !bubble || !words) return;
    const start = place.current;
    let began = 0;
    let way: Place | null = null;
    let aimed: Place | null = null;
    let ticket = 0;
    let lastTime = performance.now();
    const { stays = Infinity } = hintOf(hint) ?? {};
    const isHere = isMe(pathname) || !!groupOf(pathname);
    const space = Number(groupOf(pathname) ?? ME);
    shownFor.current = 0;

    /** The next one that is on the screen, from the last thing they did. */
    const findNext = () => {
      const from = last.current ? IDS.indexOf(last.current) + 1 : 0;
      const left = [...IDS.slice(from), ...IDS.slice(0, from)].filter(
        (id) => id !== hint && !done.current.has(id)
      );
      // The first can still be on its way, so the others wait a bit.
      const ready =
        lostFor.current > PATIENCE ? left : left.slice(0, hint ? 0 : 1);
      return ready.find((id) => placeOf(id, 0));
    };

    const follow = () => {
      ticket = requestAnimationFrame(follow);
      const time = performance.now();
      // Not the time that the app was away.
      const passed = Math.min(time - lastTime, 100);
      lastTime = time;
      const hide = () => {
        bubble.style.opacity = "0";
        bubble.inert = true;
      };
      if (isOver || !isHere || time < movesUntil.current) return hide();
      // They let go of the card, and its page opens in a moment.
      if (getDeck(space).target) {
        hide();
        act(hint);
        return finish("swipe");
      }
      // The next page is not there yet, or a drawer is over this one.
      if (!isShown(pathname) || document.querySelector(DRAWER)) return hide();
      if (
        !done.current.has("transactions") &&
        find("transactions")?.getAttribute("aria-selected") === "true"
      ) {
        act(hint);
        movesUntil.current = time + SLIDE;
        return finish("transactions");
      }

      const aim = hint && placeOf(hint, words.offsetWidth);
      lostFor.current = aim ? 0 : lostFor.current + passed;
      if (!aim) {
        hide();
        const next = findNext();
        if (next) setShown(next);
        return;
      }
      // A page or a tab that still slides in would drag it along.
      const isSliding = !began && (aim.x !== aimed?.x || aim.y !== aimed?.y);
      aimed = aim;
      if (isSliding) return hide();
      bubble.style.opacity = "1";
      bubble.inert = false;
      // Once it was there, it does not come by itself anymore.
      if (!isSaved.current) saveSeen();
      isSaved.current = true;
      shownFor.current += passed;
      if (shownFor.current > stays) return finish(hint);
      // What is left of the way from the last place gets less and less.
      began ||= time;
      way ??=
        start && !wantsCalm()
          ? {
              x: start.x - aim.x,
              y: start.y - aim.y,
              tip: start.tip - aim.tip,
              width: start.width - aim.width,
            }
          : { x: 0, y: 0, tip: 0, width: 0 };
      const late = (time - began) / GLIDE;
      const left = (1 + late) * Math.exp(-late);
      const now = {
        x: aim.x + way.x * left,
        y: aim.y + way.y * left,
        tip: aim.tip + way.tip * left,
        width: aim.width + way.width * left,
      };
      place.current = now;
      bubble.style.transform = `translate(${now.x}px, ${now.y}px)`;
      bubble.style.width = `${now.width}px`;
      bubble.style.setProperty("--tip", `${now.tip}px`);
    };
    follow();
    return () => cancelAnimationFrame(ticket);
  }, [isOn, hint, isOver, pathname, act, finish]);

  useEffect(() => {
    if (hint !== "swipe" || wantsCalm()) return;
    const move = () => {
      if (placeOf("swipe", 0) && !document.querySelector(DRAWER))
        void (nudgeCard(0.2) || nudgeCard(-0.2));
    };
    const first = setTimeout(move, NUDGE.wait);
    const more = setInterval(move, NUDGE.every);
    return () => {
      clearTimeout(first);
      clearInterval(more);
    };
  }, [hint]);

  if (!isOn) return null;
  return createPortal(
    <div
      ref={bubbleRef}
      role="status"
      className="text-callout/5 before:left-(--tip) pointer-events-none fixed left-0 top-0 z-10 h-9 rounded-[14px] bg-[rgb(44_44_46/0.92)] text-white opacity-0 shadow-lg transition-opacity duration-200 before:absolute before:-top-1 before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit dark:bg-[rgb(72_72_76/0.95)]"
    >
      <div className="relative h-full overflow-hidden rounded-[14px]">
        <span
          key={words}
          ref={wordsRef}
          className="starting:opacity-0 absolute left-0 top-0 whitespace-nowrap py-2 pl-3.5 pr-9 transition-opacity duration-300"
        >
          {words}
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
