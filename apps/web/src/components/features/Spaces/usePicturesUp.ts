import { type RefObject, useLayoutEffect, useRef } from "react";
import { setPointerTarget } from "./cardPointer";
import { wantsCalm } from "./CardShape";
import { getDeck, ME, onDeck } from "./deck";
import { BAR_TOP, getPicturesSlot, PICTURES } from "./topBar";

/** Below the header, where the strip begins. */
const TOP = 96;
/** Before the first picture in the small row. */
export const ROW_START = 12;
/** A picture as it is in the strip and in the row: how big, and how quiet. */
const SIZE = { strip: 52, strayStrip: 52 * 0.86, row: 34 };
export const STRAY = { scale: 0.78, opacity: 0.75 };

/** The picture that the pointer is at, counted from the first. For the next page. */
let pos: number | null = null;

const between = (from: number, to: number, part: number) =>
  from + (to - from) * part;
const clamp = (value: number, min = 0, max = 1) =>
  Math.max(min, Math.min(max, value));

interface PicturesUp {
  chatId?: number;
  /** All of the spaces in their order, as they are in both rows. */
  ids: number[];
  /** Scrolls with the page, from where the strip is. */
  markRef: RefObject<HTMLElement | null>;
  /** Around the strip. Stays where it is while the page scrolls. */
  boxRef: RefObject<HTMLElement | null>;
  stripRef: RefObject<HTMLElement | null>;
  rowRef: RefObject<HTMLElement | null>;
  titleRef: RefObject<HTMLElement | null>;
  /** Where the card points before anything went up. */
  getTarget: () => { x: number; seen: number } | undefined;
}

/**
 * The strip's own pictures go up between Telegram's buttons as the page
 * scrolls, and get smaller. Up there the small row takes over, which looks the
 * same, because a phone can only scroll what is really that narrow.
 *
 * All that moves up there follows one number, `pos`: the pointer, how big each
 * picture is, and how far the row scrolls.
 */
const usePicturesUp = ({
  chatId,
  ids,
  markRef,
  boxRef,
  stripRef,
  rowRef,
  titleRef,
  getTarget,
}: PicturesUp) => {
  const latest = useRef(getTarget);
  latest.current = getTarget;
  const order = ids.join();
  /** For when the strip itself scrolls, or what is in it moves. */
  const redraw = useRef<() => void>(undefined);

  useLayoutEffect(() => {
    const slot = getPicturesSlot();
    const [mark, box, strip, row] = [markRef, boxRef, stripRef, rowRef].map(
      ({ current }) => current
    );
    const ids = order.split(",").map(Number);
    const space = chatId ?? ME;
    const index = ids.indexOf(space);
    if (!slot || !mark || !box || !strip || !row || index < 0) return;
    const inRow = [...row.querySelectorAll<HTMLElement>("[data-space]")];
    const ring = row.querySelector<HTMLElement>("[data-slot=row-ring]");
    const ringUp = row.parentElement?.querySelector<HTMLElement>(
      "[data-slot=ring-up]"
    );
    const inStrip = new Map(
      [...strip.querySelectorAll<HTMLElement>("[data-space]")].map((one) => [
        Number(one.dataset.space),
        one,
      ])
    );
    const first = inStrip.get(ids[0]);
    if (!first) return;
    pos = clamp(pos ?? index, 0, ids.length - 1);

    /** The middle of a picture in the strip, from the top of its box. */
    const middle = strip.offsetTop + first.offsetTop + 6 + 29;
    const middleUp = slot.top + PICTURES / 2;
    const xInRow = (at: number) => ROW_START + PICTURES * (at + 0.5);
    const leftFor = (at: number) =>
      clamp(
        xInRow(at) - row.clientWidth / 2,
        0,
        Math.max(0, row.scrollWidth - row.clientWidth)
      );

    let drawnPos = -1;
    let drawnUp = -1;
    let drawnGone = -1;
    let drawnLeft = -1;
    let height = box.offsetHeight;
    /** Where the pictures are in the strip, before any of them moves. */
    let places: number[] = [];
    let stripEnd = 0;
    let rowWidth = row.clientWidth;
    const measure = () => {
      places = ids.map((id) => {
        const one = inStrip.get(id);
        return one
          ? strip.offsetLeft + one.offsetLeft + one.offsetWidth / 2
          : 0;
      });
      stripEnd = strip.offsetLeft + strip.clientWidth;
      rowWidth = row.clientWidth;
      height = box.offsetHeight;
    };
    const draw = () => {
      // All that is read comes first, so that a frame is laid out only once.
      const at = pos ?? index;
      const left = row.scrollLeft;
      const { scrollLeft } = strip;
      const range = TOP + height - BAR_TOP;
      const up = clamp((TOP - mark.getBoundingClientRect().top) / range);
      if (up > 0 && drawnUp <= 0) measure();
      const big = latest.current();
      // Sideways it is quicker, so that none goes behind Telegram's buttons.
      const aside = 1 - (1 - up) ** 3;
      const nearness = (place: number) => 1 - Math.min(1, Math.abs(place - at));

      const isSame = at === drawnPos && up === drawnUp;
      if (at !== drawnPos) {
        if (ring) ring.style.translate = `${xInRow(at)}px 0`;
        drawnPos = at;
        inRow.forEach((one, place) => {
          const near = nearness(place);
          one.style.scale = String(between(STRAY.scale, 1, near));
          one.style.opacity = String(between(STRAY.opacity, 1, near));
        });
      }

      if (up !== drawnUp) {
        row.parentElement?.toggleAttribute("data-up", up === 1);
        box.style.visibility = up === 1 ? "hidden" : "";
        // Nothing that fades with it is left after this, so that the pictures
        // are not drawn again for the rest of the way.
        const gone = up < 1 ? Math.min(up, 0.34) : 1;
        if (gone !== drawnGone) box.style.setProperty("--up", String(gone));
        drawnGone = gone;
        // Gone before the pictures get there.
        if (titleRef.current)
          titleRef.current.style.opacity = String(clamp(1 - 3.5 * up));
      }
      if (up > 0 && up < 1) {
        strip.style.setProperty("--edge", String(aside));
        strip.style.setProperty("--from", `${slot.left * aside}px`);
        strip.style.setProperty(
          "--to",
          `${(stripEnd - innerWidth + slot.left) * aside}px`
        );
        const y = between(0, middleUp - TOP - middle, up);
        ids.forEach((id, place) => {
          const one = inStrip.get(id);
          if (!one) return;
          const from = places[place] - scrollLeft;
          const to = slot.left + xInRow(place) - left;
          const isSeen =
            (from > -60 && from < innerWidth + 60) ||
            (to > slot.left - 40 && to < innerWidth - slot.left + 40);
          if (!isSeen) return void (one.style.opacity = "0");
          const near = nearness(place);
          const small =
            (SIZE.row * between(STRAY.scale, 1, near)) /
            between(SIZE.strayStrip, SIZE.strip, near);
          one.style.transform = `translate(${(to - from) * aside}px, ${y}px) scale(${between(1, small, aside)})`;
          one.style.opacity = String(
            between(1, between(STRAY.opacity, 1, near), up)
          );
        });
      } else if (up !== drawnUp && drawnUp > 0) {
        for (const one of inStrip.values())
          one.style.transform = one.style.opacity = "";
        strip.style.removeProperty("--edge");
        strip.style.removeProperty("--from");
        strip.style.removeProperty("--to");
      }
      drawnUp = up;

      // * The card points at it, also up there ===================================================
      // Up there nothing moves while only the page scrolls.
      if (isSame && up === 1 && left === drawnLeft) return;
      drawnLeft = left;
      const x = xInRow(at) - left;
      const room = Math.min(x, rowWidth - x);
      const seen = clamp((room - 2) / 24);
      if (!big) return;
      const target = {
        x: between(big.x, slot.left + x, aside),
        seen: between(big.seen, seen, up),
      };
      if (ringUp) {
        // The ring for the amount is gone before this one comes.
        const shows = up < 1 ? clamp(2.5 * up - 0.75) * target.seen : 0;
        ringUp.style.opacity = String(shows);
        const y = between(TOP + middle - middleUp, 0, up);
        const size = between((SIZE.strip + 10) / (SIZE.row + 6), 1, aside);
        ringUp.style.transform = `translate(${target.x - slot.left}px, ${y}px) scale(${size})`;
      }
      setPointerTarget({
        ...target,
        up,
      });
    };

    // * To the next picture =======================================================================
    let frame = 0;
    /** Goes there by itself, after a tap. */
    const goTo = (target: number) => {
      cancelAnimationFrame(frame);
      const start = pos ?? target;
      const startLeft = row.scrollLeft;
      const endLeft = leftFor(target);
      let speed = 0;
      let time = performance.now();
      const step = (now: number) => {
        // In small steps, so that a slow phone gets to the same place.
        let rest = Math.min(64, now - time) / 1000;
        time = now;
        let at = pos ?? target;
        for (; rest > 0; rest -= 0.004) {
          const seconds = Math.min(rest, 0.004);
          speed += (-190 * (at - target) - 25 * speed) * seconds;
          at += speed * seconds;
        }
        const isDone = Math.abs(at - target) < 0.002 && Math.abs(speed) < 0.02;
        pos = isDone ? target : at;
        const part = (pos - start) / (target - start || 1);
        row.scrollLeft = between(startLeft, endLeft, clamp(part));
        draw();
        frame = isDone ? 0 : requestAnimationFrame(step);
      };
      if (wantsCalm() || Math.abs(start - target) < 0.002) {
        pos = target;
        row.scrollLeft = endLeft;
        return draw();
      }
      frame = requestAnimationFrame(step);
    };
    /** How far someone had scrolled the row when the swipe began. */
    let astray: { pos: number; left: number } | null = null;
    const followDeck = () => {
      const { between: cards, offset } = getDeck(space);
      if (!cards || !offset) {
        astray = null;
        if (!frame && Math.abs((pos ?? index) - index) > 0.002) goTo(index);
        else draw();
        return;
      }
      cancelAnimationFrame(frame);
      frame = 0;
      const [from, to] = cards.spaces.map((one) => ids.indexOf(one ?? ME));
      astray ??= {
        pos: pos ?? index,
        left: row.scrollLeft - leftFor(pos ?? index),
      };
      pos = between(from, to, cards.part);
      const left = 1 - Math.min(1, Math.abs(pos - astray.pos));
      row.scrollLeft = leftFor(pos) + astray.left * left;
      draw();
    };

    const onScroll = ({ target }: Event) => {
      if (target instanceof Node && target.contains(mark)) draw();
      else if (target === row && !frame) draw();
    };
    if (pos === index || getDeck(space).offset) followDeck();
    else goTo(index);
    draw();
    redraw.current = draw;
    const stop = onDeck(followDeck);
    const options = { capture: true, passive: true };
    document.addEventListener("scroll", onScroll, options);
    const observer = new ResizeObserver(() => {
      measure();
      draw();
    });
    observer.observe(box);
    addEventListener("resize", draw);
    return () => {
      cancelAnimationFrame(frame);
      redraw.current = undefined;
      stop();
      document.removeEventListener("scroll", onScroll, options);
      observer.disconnect();
      removeEventListener("resize", draw);
    };
  }, [chatId, order, markRef, boxRef, stripRef, rowRef, titleRef]);
  return redraw;
};

export default usePicturesUp;
