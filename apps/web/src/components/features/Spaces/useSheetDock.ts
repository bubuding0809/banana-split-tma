import { type RefObject, useLayoutEffect } from "react";
import {
  BAR,
  BAR_GAP,
  foldRange,
  ROW_REST,
  rowWidth,
  setFold,
  setLess,
  setSlim,
} from "./topBar";

/** Of the sheet's top corners, when it is not near the strip. */
const RADIUS = 28;

/**
 * Turns the card into a bar as the page scrolls, and lets the white sheet join
 * it: its corners get flat, and what is behind the bar gets the sheet's colour.
 */
const useSheetDock = (sheetRef: RefObject<HTMLElement | null>) => {
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const strip = sheet?.parentElement?.querySelector<HTMLElement>(
      "[data-slot=bar-light]"
    );
    if (!sheet || !strip) return;
    const lights = sheet.parentElement?.querySelectorAll<HTMLElement>(
      "[data-slot=strip-light]"
    );
    const deck = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=card-scroller]"
    );
    const end = sheet.parentElement?.querySelector("[data-slot=card-end]");
    const card = deck?.querySelector("section");
    const light = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=card-glow]"
    );
    const stripLight = strip.querySelector<HTMLElement>(
      "[data-slot=strip-light]"
    );
    const row = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=row-strip]"
    );
    const under = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=under-bar]"
    );
    /** How wide the bar gets, and the name in it. */
    const measure = () => {
      if (!card || !deck) return;
      const width = rowWidth(innerWidth);
      const less = card.offsetWidth - width;
      setLess(less);
      for (const one of [deck, row])
        one?.style.setProperty("--less", `${less}px`);
      deck.style.setProperty("--name", `${width - ROW_REST}px`);
      drawnSlim = -1;
    };
    /** The pictures beside the bar push its end away as they scroll. */
    const fold = () => {
      if (!deck) return;
      const pictures = row?.querySelector("nav");
      const range = foldRange(innerWidth);
      const part = Math.max(
        0,
        Math.min(1, (pictures?.scrollLeft ?? 0) / range)
      );
      if (part === drawnFold) return;
      drawnFold = part;
      // Only on this page's own card, as the ones beside it can't be seen.
      card?.style.setProperty("--fold", String(part));
      card?.style.setProperty("--folded", `${part * range}px`);
      deck.toggleAttribute("data-fold", part > 0);
      setFold(part);
    };
    let drawnFold = -1;
    let drawn = -1;
    let drawnSlim = -1;
    /** The card gives up as much of its height as the page scrolls. */
    const shrink = (edge: number) => {
      if (!deck || !end || !card) return 0;
      const range = card.offsetHeight - BAR + BAR_GAP / 2;
      const left = end.getBoundingClientRect().top - edge;
      const slim = Math.max(0, Math.min(1, 1 - left / range));
      if (slim === drawnSlim) return slim;
      drawnSlim = slim;
      for (const one of [deck, light, row])
        one?.style.setProperty("--slim", String(slim));
      row?.toggleAttribute("data-slim", slim > 0.5);
      deck.toggleAttribute("data-slim", slim > 0.5);
      setSlim(slim);
      return slim;
    };
    const follow = () => {
      // Not where the strip looks to be, because it slides in and out.
      const edge = strip.offsetTop + strip.offsetHeight;
      const left = sheet.getBoundingClientRect().top - edge;
      const slim = shrink(edge);
      // What is between the card and the sheet would show through the glass.
      if (under?.offsetHeight) {
        const covered = edge - BAR_GAP / 2 - under.getBoundingClientRect().top;
        under.style.maskImage =
          covered > 0
            ? `linear-gradient(transparent ${covered}px, black ${covered + 12}px)`
            : "";
      }
      // Down to the sheet, wherever that is, so that there is no line between.
      if (stripLight)
        stripLight.style.height = `${Math.min(left, sheet.offsetHeight) + strip.offsetHeight}px`;
      const part = Math.min(1, 1.5 * slim);
      // Nothing is drawn again on the rest of the way.
      if (part === drawn) return;
      drawn = part;
      const radius = `${RADIUS * (1 - part)}px`;
      sheet.style.borderTopLeftRadius = radius;
      sheet.style.borderTopRightRadius = radius;
      for (const light of lights ?? []) light.style.opacity = String(part);
    };
    measure();
    fold();
    follow();
    const onResize = () => {
      measure();
      drawnFold = -1;
      fold();
      follow();
    };
    // Whatever the page scrolls in. What scrolls in the sheet does not move it.
    const onScroll = ({ target }: Event) => {
      if (!(target instanceof Node)) return;
      if (target.contains(sheet)) follow();
      else if (row?.contains(target)) fold();
    };
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", onScroll, options);
    addEventListener("resize", onResize);
    // What loads later, above the sheet or in it, moves it without a scroll.
    const observer = new ResizeObserver(onResize);
    for (const part of sheet.parentElement?.children ?? [])
      observer.observe(part);
    return () => {
      observer.disconnect();
      document.removeEventListener("scroll", onScroll, options);
      removeEventListener("resize", onResize);
    };
  }, [sheetRef]);
};

export default useSheetDock;
