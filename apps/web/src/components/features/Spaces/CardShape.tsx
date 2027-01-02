import { useLayoutEffect, useRef } from "react";
import {
  getPointerTarget,
  getShownX,
  onPointerTarget,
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

/** As a bar, its glass rises this far and goes around the picture above it. */
export const BUBBLE = 44;

type Point = [x: number, y: number];
/** The left half of the pointer and of the bubble: from the card to the top. */
const POINTER: Point[] = [
  [-HALF, 0],
  [-14.5, 0],
  [-11, 3.25],
  [-8.1, 6.5],
  [-5.3, 9.75],
  [-3, TIP],
  [0, TIP],
];
const AROUND: Point[] = [
  [-31, 0],
  [-24, 0],
  [-21, 4],
  [-21, BUBBLE - 21],
  [-21, BUBBLE - 9.4],
  [-11.6, BUBBLE],
  [0, BUBBLE],
];

/** What sticks out of the top, around `x`. */
const bumpPath = (
  x: number,
  top: number,
  /** From 0, for a pointer, to 1 for a bubble. */
  grown: number,
  /** From 1 to 0, when it is flat. */
  part: number,
  edge: number
) => {
  const half = POINTER.map(([fromX, fromY], i): Point => {
    const [toX, toY] = AROUND[i];
    const away = fromX + (toX - fromX) * grown;
    return [
      away && Math.min(0, away + edge * grown),
      (fromY + (toY - fromY) * grown) * part,
    ];
  });
  const at = (side: number) => (i: number) =>
    `${x + side * half[i][0]} ${top - half[i][1]}`;
  const [left, right] = [at(1), at(-1)];
  return [
    `H${x + half[0][0]}`,
    `C${left(1)} ${left(2)} ${left(3)}C${left(4)} ${left(5)} ${left(6)}`,
    `C${right(5)} ${right(4)} ${right(3)}C${right(2)} ${right(1)} ${right(0)}`,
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
  grown: number,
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
  const bump = grown
    ? bumpPath(x, top, grown, tip / TIP, edge)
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
}

/** The card's shape, with a pointer that glides to the picture above. */
const CardShape = ({ space, slot = 0 }: CardShapeProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const bandRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const hasBubble = !!getPicturesSlot();
  const rise = hasBubble ? BUBBLE : TIP;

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
    let wasMoving = false;
    const draw = () => {
      // The cards beside a small bar can't be seen.
      if (slot && getSlim() === 1 && boxSlim === 1 && getLess()) return;
      // As a bar it stays where it is, and measuring it again costs time.
      // With a bubble it still moves, as people swipe it.
      const isMoving = hasBubble && getDeck(space).offset !== 0;
      if (getSlim() < 1 || boxSlim < 1 || isMoving || wasMoving)
        box = element.getBoundingClientRect();
      wasMoving = isMoving;
      boxSlim = getSlim();
      // The whole card is a bit smaller between Telegram's buttons.
      const scale = scaleAt(boxSlim);
      const { left } = box;
      const [full, height] = [box.width / scale, box.height / scale];
      const folded = getFold() * foldRange(innerWidth);
      const width = full - (getLess() + folded) * getSlim();
      const { x, seen } = getPointerTarget();
      // Half way to the next card, neither of the two points.
      const beside = Math.abs(slot - getDeck(space).offset);
      const slim = getSlim();
      const tip =
        TIP *
        seen *
        Math.max(0, 1 - 2 * beside) *
        (hasBubble ? 1 : Math.max(0, 1 - 3 * slim));
      const late = Math.max(0, 2 * slim - 1);
      // It goes down as a pointer, and comes up at the next picture as one.
      const grown = hasBubble ? (late * late * (3 - 2 * late) * tip) / TIP : 0;
      const less = (height - rise - BAR) * slim;
      if (!slot) setShownX(x + away);
      const clear = radius + 12 + 22 * grown;
      // Without a tip its shape stays the same, so it is not drawn again.
      const at = tip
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
          grown,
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
    if (!slot && shownX !== null && !wantsCalm())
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
      draw();
    });
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      stopSlim();
      observer.disconnect();
    };
  }, [space, slot, hasBubble, rise]);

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
