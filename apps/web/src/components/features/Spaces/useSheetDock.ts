import { type RefObject, useLayoutEffect } from "react";
import { wantsCalm } from "./CardShape";
import {
  BAR,
  BAR_GAP,
  foldRange,
  getPicturesSlot,
  getSlot,
  ROW_REST,
  rowWidth,
  setFold,
  setLess,
  setSlim,
  WORD,
  SLOT_GAIN,
  scaleAt,
} from "./topBar";

/** Of the sheet's top corners, when it is not near the strip. */
const RADIUS = 28;
/** In ms. After this long without a scroll, the page stands still. */
const REST = 140;
/** In pixels. So far is enough to go on that way, when it is let go. */
const ENOUGH = 24;

const TOUCHES = ["touchstart", "touchend", "touchcancel"] as const;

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
    const shape = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=bar-shape]"
    );
    const heading = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=top-title]"
    );
    const under = sheet.parentElement?.querySelector<HTMLElement>(
      "[data-slot=under-bar]"
    );
    const frame = sheet.closest(".mobile-wrap");
    /** How wide the bar gets, and the name in it. */
    const measure = () => {
      // `100vh` can be more than what is seen, and the sheet would end up
      // under the bar by the difference.
      if (frame?.clientHeight)
        sheet.style.maxHeight = `${frame.clientHeight - strip.offsetTop - strip.offsetHeight}px`;
      if (!card || !deck) return;
      const width = Math.min(rowWidth(innerWidth), card.offsetWidth);
      const less = card.offsetWidth - width;
      setLess(less);
      for (const one of [deck, row])
        one?.style.setProperty("--less", `${less}px`);
      deck.style.setProperty(
        "--name",
        `${width - ROW_REST - (getPicturesSlot() ? WORD - 32 : 0)}px`
      );
      drawnSlim = -1;
    };
    /** The pictures beside the bar push its end away as they scroll. */
    const fold = () => {
      if (!deck) return;
      const pictures = row?.querySelector("nav");
      const range = foldRange(innerWidth);
      const part =
        range && Math.max(0, Math.min(1, (pictures?.scrollLeft ?? 0) / range));
      if (part === drawnFold) return;
      drawnFold = part;
      // Only on this page's own card, as the ones beside it can't be seen.
      card?.style.setProperty("--fold", String(part));
      card?.style.setProperty("--folded", `${part * range}px`);
      deck.toggleAttribute("data-fold", part > 0);
      setFold(part);
    };
    let cut = 0;
    let drawnFold = -1;
    let drawn = -1;
    let drawnSlim = -1;
    /** The card gives up as much of its height as the page scrolls. */
    const shrink = (edge: number) => {
      if (!deck || !end || !card) return 0;
      const range =
        card.offsetHeight - BAR + BAR_GAP / 2 + (getSlot() ? SLOT_GAIN : 0);
      const left = end.getBoundingClientRect().top - edge;
      const slim = Math.max(0, Math.min(1, 1 - left / range));
      if (slim === drawnSlim) return slim;
      drawnSlim = slim;
      for (const one of [deck, light, row, heading])
        one?.style.setProperty("--slim", String(slim));
      row?.toggleAttribute("data-slim", slim > 0.5);
      deck.toggleAttribute("data-slim", slim > 0.5);
      if (getPicturesSlot()) {
        // Its box goes over the pictures above and the tabs below, and would
        // take their taps.
        const isDocked = slim === 1;
        const below = deck.offsetHeight - 56 - BAR;
        deck.style.clipPath = isDocked
          ? `inset(56px var(--page-x) ${below}px round 24px)`
          : slim
            ? `inset(0 0 ${(below - 8) * slim}px)`
            : "";
        deck.style.setProperty("--docked", isDocked ? "1" : "0");
        deck.toggleAttribute("data-docked", isDocked);
        if (shape) {
          shape.style.setProperty("--card", `${card.offsetHeight}px`);
          shape.style.visibility = isDocked ? "visible" : "";
        }
      }
      const slot = getSlot();
      if (slot) {
        // Up at the end, when it is narrow enough to pass the buttons.
        deck.style.translate = `${slot.x * slim}px ${slot.y * slim ** 3}px`;
        deck.style.scale = String(scaleAt(slim));
        // What is below the bar would take the taps of the pictures.
        const below = (deck.offsetHeight - 16 - BAR - 8) * slim;
        deck.style.clipPath = slim ? `inset(0 0 ${below}px)` : "";
      }
      setSlim(slim);
      return slim;
    };
    const follow = () => {
      // Not where the strip looks to be, because it slides in and out.
      const edge = strip.offsetTop + strip.offsetHeight;
      const left = sheet.getBoundingClientRect().top - edge;
      // It can be pulled past its place, but is never seen over the bar. To
      // move it back would let the page scroll that much further.
      const over = Math.max(0, -left);
      if (over !== cut)
        sheet.style.clipPath = over ? `inset(${over}px 0 0)` : "";
      cut = over;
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
    // The top is a whole card or a bar, and never stays in between.
    let timer: ReturnType<typeof setTimeout>;
    let isHeld = false;
    let page: Element | null = null;
    /** Where the page last stood still. */
    let from = 0;
    const settle = () => {
      if (!page || !end || isHeld) return;
      const top = page.scrollTop;
      const moved = top - from;
      from = top;
      const edge = strip.offsetTop + strip.offsetHeight;
      const bar = top + end.getBoundingClientRect().top - edge;
      if (top < 1 || top > bar - 1) return;
      const isDown = Math.abs(moved) > ENOUGH ? moved > 0 : top > bar / 2;
      // Up by a pixel, or the last bit could be missing.
      from = isDown ? Math.ceil(bar) : 0;
      page.scrollTo?.({ top: from, behavior: wantsCalm() ? "auto" : "smooth" });
    };
    const wait = () => {
      clearTimeout(timer);
      if (!isHeld) timer = setTimeout(settle, REST);
    };
    const onTouch = ({ touches }: TouchEvent) => {
      isHeld = touches.length > 0;
      wait();
    };
    // Whatever the page scrolls in. What scrolls in the sheet does not move it.
    const onScroll = ({ target }: Event) => {
      if (!(target instanceof Node)) return;
      if (target.contains(sheet)) {
        page = target instanceof Element ? target : document.scrollingElement;
        follow();
        wait();
      }
      if (row?.contains(target)) fold();
    };
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", onScroll, options);
    for (const type of TOUCHES)
      document.addEventListener(type, onTouch, options);
    addEventListener("resize", onResize);
    // What loads later, above the sheet or in it, moves it without a scroll.
    const observer = new ResizeObserver(onResize);
    for (const part of sheet.parentElement?.children ?? [])
      observer.observe(part);
    if (frame) observer.observe(frame);
    return () => {
      observer.disconnect();
      clearTimeout(timer);
      sheet.style.clipPath = "";
      sheet.style.maxHeight = "";
      for (const type of TOUCHES)
        document.removeEventListener(type, onTouch, options);
      document.removeEventListener("scroll", onScroll, options);
      removeEventListener("resize", onResize);
    };
  }, [sheetRef]);
};

export default useSheetDock;
