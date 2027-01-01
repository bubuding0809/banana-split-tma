import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLocation } from "@tanstack/react-router";
import { X } from "lucide-react";
import { cn } from "@repo/ui/lib/utils";
import { wantsCalm } from "../CardShape";
import { nudgeCard, saveKnowsSwipe } from "../swipeHint";
import { useMyGroups } from "../useMyGroups";
import { endTour, setHint, type HintId } from "./tour";

type Page = "me" | "group" | "settings" | "other";

interface Hint {
  id: HintId;
  on: Page;
  target: string;
  words: string;
}

/** In this order. One without its button on the page is left out. */
const HINTS: Hint[] = [
  {
    id: "open",
    on: "me",
    target: '[data-tour="groups"] [data-space]:not([data-space="0"])',
    words: "Tap to open",
  },
  {
    id: "swipe",
    on: "group",
    target: '[data-tour="card"]',
    words: "Swipe to switch",
  },
  {
    id: "home",
    on: "group",
    target: '[data-tour="groups"] [data-space="0"]',
    words: "Everything together",
  },
  {
    id: "combine",
    on: "me",
    target: '[data-tour="combine"]',
    words: "One debt per friend",
  },
  {
    id: "settings",
    on: "me",
    target: '[data-tour="settings"]',
    words: "Connect ChatGPT or Claude",
  },
  { id: "apps", on: "settings", target: '[data-tour="apps"]', words: "Here" },
];

/** So that a page can come to rest before something points at it. */
const REST = 700;
/** How often the button, or the card, moves a little by itself. */
const EVERY = 2600;
/** Telegram's own buttons and the title are above this. */
const TOP = 96;
const EDGE = 12;
const GAP = 8;

const pageOf = (path: string): { page: Page; chatId?: string } => {
  if (/\/chat\/?$/.test(path)) return { page: "me" };
  // Your own, and not those of a group: its id is below zero.
  if (/\/chat\/\d+\/settings\/?$/.test(path)) return { page: "settings" };
  const chatId = /\/chat\/(-\d+)\/?$/.exec(path)?.[1];
  return { page: chatId ? "group" : "other", chatId };
};

/** Where it is, if someone can see and touch it now. */
const rectOf = (target: string) => {
  if (document.querySelector('[role="dialog"]')) return null;
  const rect = document.querySelector(target)?.getBoundingClientRect();
  if (!rect?.width || rect.top < TOP || rect.bottom > innerHeight) return null;
  return rect;
};

/**
 * Points at what is new, on the real pages. Nothing is covered or blocked:
 * a hint is gone once they did it, and waits while they do something else.
 */
const HomeTour = () => {
  const { pathname } = useLocation();
  const { isPending } = useMyGroups();
  const { page, chatId } = pageOf(pathname);
  const [done, setDone] = useState<HintId[]>([]);
  const [hint, setShown] = useState<Hint | null>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const last = useRef({ page, chatId });

  // Its own small nudge would come in between.
  useEffect(saveKnowsSwipe, []);
  useEffect(() => () => setHint(null), []);

  // * What they did ===============================================================================
  useEffect(() => {
    const from = last.current;
    last.current = { page, chatId };
    const did: HintId[] = [];
    if (page === "group") did.push("open");
    if (from.page === "group" && page === "group" && from.chatId !== chatId)
      did.push("swipe");
    if (from.page === "group" && page === "me") did.push("swipe", "home");
    if (page === "settings") did.push("settings");
    if (did.length) setDone((before) => [...new Set([...before, ...did])]);
    // That was the last one, whether they opened it or not.
    if (from.page === "settings" && page !== "settings") endTour();
  }, [page, chatId]);
  useEffect(() => {
    const onClick = ({ target }: MouseEvent) => {
      if ((target as Element).closest?.('[data-tour="combine"]'))
        setDone((before) => [...before, "combine"]);
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  // * Which one shows =============================================================================
  useEffect(() => {
    setShown(null);
    setHint(null);
    if (isPending) return;
    const pick = () => {
      if (document.querySelector('[role="dialog"]')) return;
      const next = HINTS.find(
        ({ id, on, target }) =>
          on === page &&
          !done.includes(id) &&
          document.querySelector(target)?.getBoundingClientRect().width
      );
      if (!next) return;
      clearInterval(timer);
      // Your own picture can be off the side by now.
      document.querySelector(next.target)?.scrollIntoView?.({
        behavior: "smooth",
        block: "nearest",
        inline: "nearest",
      });
      setShown(next);
      setHint(next.id);
    };
    const timer = setInterval(pick, REST);
    return () => clearInterval(timer);
  }, [page, chatId, done, isPending]);

  // * Showing it ==================================================================================
  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    if (!hint || !bubble) return;
    let ticket = 0;
    const follow = () => {
      ticket = requestAnimationFrame(follow);
      const rect = rectOf(hint.target);
      const middle = rect ? rect.left + rect.width / 2 : 0;
      const isSeen = rect && middle > 0 && middle < innerWidth;
      bubble.style.visibility = isSeen ? "" : "hidden";
      if (!isSeen) return;
      const width = bubble.offsetWidth;
      const left = Math.max(
        EDGE,
        Math.min(middle - width / 2, innerWidth - EDGE - width)
      );
      bubble.style.transform = `translate(${left}px, ${rect.bottom + GAP}px)`;
      bubble.style.setProperty("--tip", `${middle - left}px`);
    };
    follow();
    return () => cancelAnimationFrame(ticket);
  }, [hint]);

  useEffect(() => {
    if (!hint || wantsCalm()) return;
    const move = () => {
      if (!rectOf(hint.target)) return;
      if (hint.id === "swipe") return void (nudgeCard(0.2) || nudgeCard(-0.2));
      document
        .querySelector(hint.target)
        ?.animate?.(
          { scale: ["1", "1.07", "1", "1.04", "1"] },
          { duration: 700, easing: "ease-in-out" }
        );
    };
    const first = setTimeout(move, 350);
    const more = setInterval(move, EVERY);
    return () => {
      clearTimeout(first);
      clearInterval(more);
    };
  }, [hint]);

  if (!hint) return null;
  return createPortal(
    <div
      ref={bubbleRef}
      key={hint.id}
      role="status"
      className="pointer-events-none fixed left-0 top-0 z-10"
    >
      <div
        className={cn(
          "starting:opacity-0 starting:-translate-y-1 flex items-center rounded-[14px] bg-[rgb(44_44_46/0.92)] pl-3.5 text-[15px] leading-5 text-white shadow-lg transition-[opacity,translate] duration-200 dark:bg-[rgb(72_72_76/0.95)]",
          "before:absolute before:-top-1 before:left-[var(--tip)] before:size-3 before:-translate-x-1/2 before:rotate-45 before:rounded-[2px] before:bg-inherit"
        )}
      >
        <span className="relative py-2">{hint.words}</span>
        <button
          type="button"
          aria-label="Hide hints"
          onClick={endTour}
          className="pointer-events-auto relative grid size-9 place-items-center text-white/55"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>,
    document.body
  );
};

export default HomeTour;
