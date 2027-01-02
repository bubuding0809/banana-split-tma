import { useLayoutEffect, useRef } from "react";
import {
  getPointerTarget,
  getShownX,
  onPointerTarget,
  type PointerTarget,
  setShownX,
} from "./cardPointer";
import { getDeck } from "./deck";
import {
  BAR,
  foldRange,
  getFold,
  getLess,
  getPicturesSlot,
  getSlim,
  onSlim,
  scaleAt,
} from "./topBar";

export const wantsCalm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the pointer sticks out of the card, and half of its width. */
const TIP = 13;
const HALF = 20;

/** Room for the drop around the picture above the bar. */
export const DROP_ROOM = 56;

/**
 * A circle that stands on the card with a round neck. A pointer is a small one
 * with a wide foot, so one can become the other.
 */
interface Drop {
  /** The middle of the circle, above the card. */
  above: number;
  radius: number;
  /** Of the curve from the card into the circle. */
  foot: number;
}
const POINTER: Drop = { above: 7, radius: 6, foot: 14 };
const FLAT: Drop = { above: -6, radius: 6, foot: 14 };
/** Half of how wide the neck is. */
const NECK = 5.5;

const mix = (from: Drop, to: Drop, part: number): Drop => ({
  above: from.above + (to.above - from.above) * part,
  radius: from.radius + (to.radius - from.radius) * part,
  foot: from.foot + (to.foot - from.foot) * part,
});

const dropFor = ({ seen, drop }: PointerTarget): Drop => {
  if (!drop) return FLAT;
  const { up, size, squeeze } = drop;
  const above = drop.above - 3 * squeeze;
  const radius = size / 2 + 2 - 3.5 * squeeze;
  const neck = NECK + 2 * squeeze;
  // So that the neck gets just as narrow.
  const reach = radius + above - neck;
  const foot =
    reach -
    Math.sqrt(Math.max(0, reach ** 2 - neck ** 2 - above ** 2 + radius ** 2));
  const late = Math.max(0, (up - 0.1) / 0.9);
  const part = late * late * (3 - 2 * late);
  return mix(FLAT, mix(POINTER, { above, radius, foot }, part), seen);
};

const dropPath = (
  x: number,
  top: number,
  { above, radius, foot }: Drop,
  edge: number
) => {
  const wide = Math.sqrt(
    Math.max(0, (radius + foot) ** 2 - (above - foot) ** 2)
  );
  if (wide < 0.5) return "";
  // Where the two curves meet.
  const inner = Math.max(0.1, radius - edge);
  const share = inner / (radius + foot);
  const [meetX, meetY] = [wide * share, above + edge - (above - foot) * share];
  const isLong = above > foot ? 1 : 0;
  const outer = radius + foot - inner;
  return [
    `H${x - wide}`,
    `A${outer} ${outer} 0 0 0 ${x - meetX} ${top - meetY}`,
    `A${inner} ${inner} 0 ${isLong} 1 ${x + meetX} ${top - meetY}`,
    `A${outer} ${outer} 0 0 0 ${x + wide} ${top}`,
  ].join("");
};

const cardPath = (
  width: number,
  height: number,
  radius: number,
  x: number,
  tip: number,
  /** Above the card, in the element that this cuts out. */
  rise: number,
  drop: Drop | null,
  /** Draws it this much smaller on each side. */
  edge = 0
) => {
  const r = Math.min(radius, height / 2) - edge;
  const start = edge + r;
  const end = width - start;
  const left = Math.max(start, x - HALF);
  const right = Math.min(end, x + HALF);
  const top = rise + edge;
  const bottom = rise + height - edge;
  const arc = `A${r} ${r} 0 0 1`;
  const bump = drop
    ? dropPath(x, top, drop, edge)
    : [
        `H${left}`,
        `C${x - (x - left) * 0.45} ${top} ${x - 6} ${top - tip} ${x} ${top - tip}`,
        `C${x + 6} ${top - tip} ${x + (right - x) * 0.45} ${top} ${right} ${top}`,
      ].join("");
  return [
    `M${start} ${top}${bump}`,
    `H${end}${arc} ${width - edge} ${top + r}V${bottom - r}`,
    `${arc} ${end} ${bottom}H${start}${arc} ${edge} ${bottom - r}V${top + r}`,
    `${arc} ${start} ${top}Z`,
  ].join("");
};

interface CardShapeProps {
  /** The page that the card is on. */
  space: number;
  /** 1 for the card after that page's own, and -1 for the one before. */
  slot?: number;
  /** Stays where it is, while what is in the bar goes past. */
  isBar?: boolean;
}

/** The card's shape, with a pointer that glides to the picture above. */
const CardShape = ({ space, slot = 0, isBar = false }: CardShapeProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const hasDrop = !!getPicturesSlot();
  const rise = hasDrop ? DROP_ROOM : TIP;

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
    // What is left to glide. It moves on top of the strip's own scrolling.
    let away = 0;
    let speed = 0;
    let frame = 0;
    let drawn = "";
    let box = element.getBoundingClientRect();
    let boxSlim = 0;
    let measuredAt = getDeck(space).offset;
    let isStale = false;
    const draw = () => {
      // The cards beside a small bar can't be seen.
      if (slot && getSlim() === 1 && boxSlim === 1 && getLess()) return;
      // The bar takes over from the card, and looks the same.
      if (hasDrop && (getSlim() === 1) !== isBar && drawn) return;
      // As a bar it stays where it is, and measuring it again costs time.
      // With the pictures above, it only moves sideways while it is swiped.
      const moves = !hasDrop || getDeck(space).offset !== measuredAt;
      if (moves ? getSlim() < 1 || boxSlim < 1 : isStale)
        box = element.getBoundingClientRect();
      isStale = false;
      measuredAt = getDeck(space).offset;
      boxSlim = getSlim();
      // The whole card is a bit smaller between Telegram's buttons.
      const scale = scaleAt(boxSlim);
      const { left } = box;
      const [full, height] = [box.width / scale, box.height / scale];
      const folded = getFold() * foldRange(innerWidth);
      const width = full - (getLess() + folded) * getSlim();
      const { x, seen } = getPointerTarget();
      // Half way to the next card, neither of the two points.
      const beside = isBar ? 0 : Math.abs(slot - getDeck(space).offset);
      const slim = getSlim();
      const tip =
        TIP * seen * Math.max(0, 1 - 2 * beside) * Math.max(0, 1 - 3 * slim);
      const drop = hasDrop
        ? dropFor({
            ...getPointerTarget(),
            seen: seen * (isBar ? 1 : Math.max(0, 1 - 2 * beside)),
          })
        : null;
      const less = (height - rise - BAR) * slim;
      if (!slot) setShownX(x + away);
      const clear = radius + 12;
      // Without a tip its shape stays the same, so it is not drawn again.
      const at =
        tip || drop
          ? Math.min(Math.max(x + away - left, clear), width - clear)
          : width / 2;
      const path = (edge = 0) =>
        cardPath(
          width,
          height - rise - less,
          radius,
          at,
          tip,
          rise,
          drop,
          edge
        );
      const outline = path();
      if (outline === drawn) return;
      drawn = outline;
      if (shadowRef.current) {
        shadowRef.current.style.bottom = `${less}px`;
        shadowRef.current.style.right = `${full - width}px`;
        shadowRef.current.style.opacity = String(1 - 0.7 * slim);
      }
      element.style.clipPath = `path("${outline}")`;
      // Only the outline, or you would see the rest of it through the glass.
      for (const [{ current }, edge] of [
        [rimRef, 1.25],
        [bandRef, 5],
      ] as const)
        if (current)
          current.style.clipPath = `path(evenodd, "${outline}${path(edge)}")`;
    };
    const shownX = getShownX();
    if (!slot && shownX !== null && !wantsCalm() && getSlim() < 1)
      away = shownX - getPointerTarget().x;
    let time = performance.now();
    const glide = (now: number) => {
      const seconds = Math.min((now - time) / 1000, 1 / 30);
      time = now;
      speed += (-240 * away - 24 * speed) * seconds;
      away += speed * seconds;
      const isDone = Math.abs(away) < 0.3 && Math.abs(speed) < 5;
      if (isDone) away = 0;
      draw();
      if (!isDone) frame = requestAnimationFrame(glide);
    };
    draw();
    if (away) frame = requestAnimationFrame(glide);
    const stop = onPointerTarget(draw);
    const stopSlim = onSlim(draw);
    const observer = new ResizeObserver(() => {
      boxSlim = 0;
      isStale = true;
      draw();
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      stopSlim();
      observer.disconnect();
    };
  }, [space, slot, isBar, hasDrop, rise]);

  return (
    <>
      {/* On its own, because the card's shape would cut it off. */}
      <div
        ref={shadowRef}
        aria-hidden
        className="rounded-card pointer-events-none absolute inset-0 shadow-[0_14px_28px_-12px_rgb(0_0_0/0.22)] dark:shadow-[0_14px_28px_-10px_rgb(0_0_0/0.7)]"
      />
      <div
        ref={ref}
        aria-hidden
        style={{ top: -rise }}
        className="glass-card rounded-card pointer-events-none absolute inset-x-0 bottom-0"
      />
      {/* The light that gathers in the edge of the glass, and its bright rim. */}
      <div
        ref={bandRef}
        aria-hidden
        style={{ top: -rise }}
        className="pointer-events-none absolute inset-x-0 bottom-0 bg-white/25 dark:bg-white/5"
      />
      <div
        ref={rimRef}
        aria-hidden
        style={{ top: -rise }}
        className="bg-linear-to-br pointer-events-none absolute inset-x-0 bottom-0 from-white via-white/50 to-white dark:from-white/50 dark:via-white/10 dark:to-white/30"
      />
    </>
  );
};

export default CardShape;
