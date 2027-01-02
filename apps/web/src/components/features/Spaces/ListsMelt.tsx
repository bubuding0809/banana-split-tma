import { useLayoutEffect, useRef } from "react";
import { wantsCalm } from "./CardShape";
import { getDeck, onDeck } from "./deck";

/** How much of the lists goes away while another card is on its way. */
const DIM = 0.5;
/** How long the old lists take to go, once the new ones are there. */
const MELT = 280;
/** And to go out of focus. */
const BLUR = 200;
/** After this long without the new lists, their placeholders show. */
const PATIENCE = 1200;

/** What was there on the last page, as a picture of it. */
interface Old {
  space: number;
  at: number;
  lists: HTMLElement;
  /** How far down it and what is in it were. */
  tops: { path: number; top: number }[];
  /** How dim they were. */
  dim: number;
}
let old: Old | null = null;

const liveTab = (pager: Element) =>
  pager.querySelector<HTMLElement>("[data-slot=tab-pane]:not([inert])");

const isLoading = (pager: Element) => {
  const tab = liveTab(pager);
  return !tab?.firstElementChild || !!tab.querySelector("[data-slot=skeleton]");
};

const copyOf = (tab: HTMLElement) => {
  const lists = tab.cloneNode(true) as HTMLElement;
  const tops = [tab, ...tab.querySelectorAll("*")].flatMap(
    ({ scrollTop: top }, path) => (top > 0 ? [{ path, top }] : [])
  );
  lists.inert = true;
  lists.dataset.slot = "old-lists";
  lists.className +=
    " bg-card absolute! inset-0 w-full! **:animate-none! **:transition-none!";
  for (const one of lists.querySelectorAll("[id]")) one.removeAttribute("id");
  // Or the pictures come a frame later than the rest.
  for (const image of lists.querySelectorAll("img")) image.decoding = "sync";
  return { lists, tops };
};

/**
 * Makes the lists of one group go into those of the next. They dim a little as
 * the card moves. When the next page opens, a copy of the old lists lies over
 * the new ones and melts away, so there is no moment with nothing there.
 * It lies under the chips, which stay sharp.
 */
const ListsMelt = ({ space }: { space: number }) => {
  const dimRef = useRef<HTMLDivElement>(null);
  const oldRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const dim = dimRef.current;
    const holder = oldRef.current;
    const pager = dim?.parentElement;
    if (!dim || !holder || !pager) return;

    let wasAway = !!dim.style.opacity;
    const follow = () => {
      const away = Math.min(1, Math.abs(getDeck(space).offset) * 1.5);
      // A card that only stands still leaves the lists to melt.
      if (!away && !wasAway) return;
      wasAway = !!away;
      dim.style.transition = "none";
      dim.style.opacity = away ? String(away * DIM) : "";
    };
    follow();

    const mine =
      old && old.space !== space && performance.now() - old.at < PATIENCE
        ? old
        : null;
    let timer = 0;
    const melt = () => {
      loaded.disconnect();
      clearTimeout(timer);
      timer = window.setTimeout(() => holder.replaceChildren(), MELT + 50);
      holder.style.transition = `opacity ${MELT}ms ease-in-out`;
      holder.style.opacity = "0";
      if (getDeck(space).offset) return follow();
      dim.style.transition = holder.style.transition;
      dim.style.opacity = "";
    };
    const loaded = new MutationObserver(() => {
      if (!isLoading(pager)) melt();
    });
    let isWaiting = false;
    if (mine) {
      const { lists, tops } = mine;
      holder.style.left = `${liveTab(pager)?.offsetLeft ?? 0}px`;
      holder.replaceChildren(lists);
      dim.style.opacity = String(mine.dim);
      const all = [lists, ...lists.querySelectorAll("*")];
      for (const { path, top } of tops) all[path].scrollTop = top;
      // Otherwise it would start with the end.
      void holder.offsetWidth;
      if (!wantsCalm()) {
        lists.style.transition = `filter ${BLUR}ms ease-out`;
        lists.style.filter = "blur(6px)";
      }
      if (isLoading(pager)) {
        isWaiting = true;
        loaded.observe(pager, { childList: true, subtree: true });
        timer = window.setTimeout(melt, PATIENCE);
        dim.style.transition = `opacity ${BLUR}ms ease-out`;
        dim.style.opacity = String(DIM);
      } else melt();
    }
    const stop = onDeck(follow);

    return () => {
      stop();
      loaded.disconnect();
      clearTimeout(timer);
      const at = performance.now();
      const tab = liveTab(pager);
      const level = Number(getComputedStyle(dim).opacity);
      // Swiped on before these were there: the ones before them go on.
      if (mine && isWaiting && isLoading(pager))
        old = { ...mine, space, at, dim: level };
      else if (tab && !isLoading(pager))
        old = { space, at, dim: level, ...copyOf(tab) };
      else old = null;
    };
  }, [space]);

  return (
    <>
      <div
        ref={oldRef}
        aria-hidden
        data-slot="lists-before"
        className="z-4 pointer-events-none absolute inset-y-0 w-1/2 overflow-clip"
      />
      <div
        ref={dimRef}
        aria-hidden
        data-slot="lists-dim"
        className="bg-card z-5 pointer-events-none absolute inset-0 opacity-0"
      />
    </>
  );
};

export default ListsMelt;
