import { type RefObject, useLayoutEffect, useRef } from "react";
import { useSearch } from "@tanstack/react-router";

/**
 * Where someone was on their own page or a group's, before another page opened
 * over it. Going back shows that again: the tab, the filters and how far down.
 */
interface Place {
  /** The group. Left out for your own page. */
  chatId?: number;
  search: Record<string, unknown>;
  /** How far down the page was, and the list on it. */
  page: number;
  list: number;
}

let last: Place | null = null;
/** The page that is there now, when it was put back to where it was. */
let isPutBack = false;

/** What opened something once. Going back must not open it again. */
const ONCE = [
  "selectedExpense",
  "selectedSettlement",
  "openCounterpartyId",
  "addNumber",
  "tour",
];
/** A list that is still loading gets this long to be tall enough. */
const PATIENCE = 1500;

export const getLastPlace = () => last;

/** After saving something, the page opens at the top, where the news is. */
export const forgetLastPlace = () => {
  last = null;
};

export const wasPutBack = () => isPutBack;

const parentsOf = (element: Element | null) => {
  const parents: Element[] = [];
  for (let node = element?.parentElement; node; node = node.parentElement)
    parents.push(node);
  return parents;
};

/** The tab itself scrolls, or the list of transactions in it. */
const listsOf = (sheet: Element | null) => {
  const tab = sheet?.querySelector("[data-slot=tab-pane]:not([inert])");
  const list = tab?.querySelector("[data-slot=transaction-list]");
  return [tab, list].filter((one) => !!one);
};

const topOf = (elements: Element[]) =>
  Math.max(0, ...elements.map(({ scrollTop }) => scrollTop));

const scrollTo = (elements: Element[], top: number) => {
  // One that is not as far down yet, or does not scroll, stays where it can.
  for (const element of elements) element.scrollTop = top;
  return Math.abs(topOf(elements) - top) < 2;
};

/**
 * Remembers where this page was when another one opens, and goes back there
 * when it is opened again. `sheet` is the element with the tabs.
 */
export const useLastPlace = (
  chatId: number | undefined,
  sheet: RefObject<HTMLElement | null>
) => {
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const latest = useRef(search);
  useLayoutEffect(() => {
    latest.current = search;
  });

  useLayoutEffect(() => {
    const place = last;
    isPutBack = !!place && place.chatId === chatId;
    const lists = () => listsOf(sheet.current);
    const page = () => parentsOf(sheet.current);

    let frame = 0;
    let isMoving = false;
    const stop = () => {
      isMoving = false;
      cancelAnimationFrame(frame);
    };
    if (place && isPutBack) {
      const until = performance.now() + PATIENCE;
      isMoving = true;
      const move = () => {
        const isThere = [
          scrollTo(page(), place.page),
          scrollTo(lists(), place.list),
        ].every(Boolean);
        if (isThere || performance.now() > until) stop();
        else frame = requestAnimationFrame(move);
      };
      move();
    }
    // Someone who is already doing something else keeps their place.
    const events = ["pointerdown", "touchstart", "wheel"] as const;
    for (const event of events)
      document.addEventListener(event, stop, { passive: true });

    return () => {
      for (const event of events) document.removeEventListener(event, stop);
      const wasMoving = isMoving;
      stop();
      if (wasMoving) return;
      const kept = Object.entries(latest.current).filter(
        ([key]) => !ONCE.includes(key)
      );
      last = {
        chatId,
        search: { ...Object.fromEntries(kept), title: "" },
        page: topOf(page()),
        list: topOf(lists()),
      };
    };
  }, [chatId, sheet]);
};
