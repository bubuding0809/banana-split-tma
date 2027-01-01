import { useLayoutEffect, useRef } from "react";
import { getDeck, onDeck } from "./deck";

/** How much of the lists goes away while another group is on its way. */
const SOFT = 0.9;
/** While the lists of the new one still load. */
const LOADING = 0.55;
/** How long until they are clear: about as long as the amounts on the card. */
const CLEAR = 320;

/** The space whose lists are there, since when, and if another was before. */
let shown: { space: number; at: number; isNew: boolean } | null = null;

/** Gone by the time that the card is two thirds of the way. */
const softOf = (offset: number) => Math.min(1, Math.abs(offset) * 1.5) * SOFT;

const isLoading = (pager: Element) => {
  const tab = pager.querySelector("[data-slot=tab-pane]:not([inert])");
  return !tab?.firstElementChild || !!tab.querySelector("[data-slot=skeleton]");
};

/**
 * Lies over the lists, in the colour of the sheet, and under their chips. It
 * comes with the card that someone swipes, so the lists go soft, and clears once
 * the ones of the next group are there. The lists themselves are not touched,
 * so it costs the same however long they are.
 */
const ListsVeil = ({ space }: { space: number }) => {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const veil = ref.current;
    const pager = veil?.parentElement;
    if (!veil || !pager) return;
    const show = (level: number, time = 0) => {
      veil.style.transition = time
        ? `opacity ${time}ms ease-out, visibility ${time}ms`
        : "none";
      veil.style.opacity = String(level);
      veil.style.visibility = level ? "visible" : "hidden";
    };

    const loaded = new MutationObserver(() => {
      if (!isLoading(pager)) clear();
    });
    const clear = () => {
      loaded.disconnect();
      if (isLoading(pager)) {
        show(LOADING, CLEAR);
        loaded.observe(pager, { childList: true, subtree: true });
      } else show(0, CLEAR);
    };

    // A new swipe can start before it is clear, and then goes on from there.
    let level = softOf(getDeck(space).offset);
    let least = 0;
    const follow = () => {
      const next = softOf(getDeck(space).offset);
      if (next === level) return;
      if (!level) least = Number(getComputedStyle(veil).opacity);
      level = next;
      loaded.disconnect();
      if (level) show(Math.max(level, least));
      else clear();
    };

    const now = performance.now();
    if (shown?.space !== space) shown = { space, at: now, isNew: !!shown };
    // Not when the same group comes back later, from a page over it.
    if (shown.isNew && now - shown.at < CLEAR) {
      show(SOFT);
      // Otherwise it would start with the end.
      void veil.offsetWidth;
      if (level) least = SOFT;
      else clear();
    } else show(level);

    const stop = onDeck(follow);
    return () => {
      stop();
      loaded.disconnect();
    };
  }, [space]);

  return (
    <div
      ref={ref}
      aria-hidden
      data-slot="lists-veil"
      className="bg-card/80 z-5 pointer-events-none invisible absolute inset-0 opacity-0 backdrop-blur-[6px]"
    />
  );
};

export default ListsVeil;
