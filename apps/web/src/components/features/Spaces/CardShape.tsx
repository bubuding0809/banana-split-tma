import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { cn } from "@repo/ui/lib/utils";
import SpacePicture from "./SpacePicture";
import { getPointerTarget, onPointerTarget } from "./cardPointer";

// Only for the demo, to compare.
const onLook = (listener: () => void) => {
  addEventListener("banana-top", listener);
  return () => removeEventListener("banana-top", listener);
};
export const useLook = () =>
  useSyncExternalStore(
    onLook,
    () => (window as { bananaTop?: string }).bananaTop ?? "plain"
  );

interface Picture {
  name: string;
  photoUrl?: string;
}
let lastPicture: Picture | null = null;

const wantsCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the pointer sticks out of the card, and half of its width. */
const TIP = 13;
const HALF = 20;

// What the last card showed. Each page has its own, but it looks like one.
let lastX: number | null = null;
let lastNet: number | null = null;

const cardPath = (
  width: number,
  height: number,
  radius: number,
  x: number,
  tip: number,
  /** Draws it this much smaller on each side. */
  edge = 0
) => {
  const r = Math.min(radius, height / 2) - edge;
  const start = edge + r;
  const end = width - edge - r;
  const left = Math.max(start, x - HALF);
  const right = Math.min(end, x + HALF);
  const top = TIP + edge;
  const bottom = TIP + height - edge;
  const arc = `A${r} ${r} 0 0 1`;
  return [
    `M${start} ${top}H${left}`,
    `C${x - (x - left) * 0.45} ${top} ${x - 6} ${top - tip} ${x} ${top - tip}`,
    `C${x + 6} ${top - tip} ${x + (right - x) * 0.45} ${top} ${right} ${top}`,
    `H${end}${arc} ${width - edge} ${top + r}V${bottom - r}`,
    `${arc} ${end} ${bottom}H${start}${arc} ${edge} ${bottom - r}V${top + r}`,
    `${arc} ${start} ${top}Z`,
  ].join("");
};

/** The card's shape, with a pointer that glides to the picture above. */
const CardShape = (picture: Picture) => {
  const look = useLook();
  const ref = useRef<HTMLDivElement>(null);
  const edgeRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const [before] = useState(lastPicture);
  useEffect(() => {
    lastPicture = picture;
  });

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
    // What is left to glide. It moves on top of the strip's own scrolling.
    let away = 0;
    let speed = 0;
    let frame = 0;
    const draw = () => {
      const { left } = element.getBoundingClientRect();
      // Not from the line above: that one grows when the card leans.
      const { offsetWidth: width, offsetHeight: height } = element;
      const { x, seen } = getPointerTarget();
      lastX = x + away;
      const at = Math.min(
        Math.max(lastX - left, radius + 12),
        width - radius - 12
      );
      const draws = (target: HTMLElement, edge: number) => {
        const path = cardPath(
          width,
          height - TIP,
          radius,
          at,
          TIP * seen,
          edge
        );
        target.style.clipPath = `path("${path}")`;
      };
      draws(element, look === "edge" ? 1.5 : 0);
      if (edgeRef.current) {
        draws(edgeRef.current, 0);
        // Of glass you would see the rest of it through the card.
        if (isGlass(look)) {
          const paths = [0, 1].map((edge) =>
            cardPath(width, height - TIP, radius, at, TIP * seen, edge)
          );
          edgeRef.current.style.clipPath = `path(evenodd, "${paths.join("")}")`;
        }
        edgeRef.current.style.setProperty("--at", `${at}px`);
      }
      if (glowRef.current)
        glowRef.current.style.transform = `translateX(${at - width / 2}px)`;
    };
    if (lastX !== null && !wantsCalm()) away = lastX - getPointerTarget().x;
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
    const observer = new ResizeObserver(draw);
    observer.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      stop();
      observer.disconnect();
    };
  }, [look]);

  const lit = (size: string) =>
    [before, picture].map(
      (one, index) =>
        one && (
          <span
            key={index}
            className={`starting:opacity-0 absolute inset-0 grid place-items-center transition-opacity duration-500 ${size}`}
          >
            <span className="block blur-[8px] saturate-150">
              <SpacePicture {...one} size={64} />
            </span>
          </span>
        )
    );

  return (
    <>
      {look === "glow" && (
        <div
          aria-hidden
          className="-inset-x-(--page-x) pointer-events-none absolute -bottom-8 -top-24 -z-10 overflow-hidden [mask-image:radial-gradient(closest-side,black_35%,transparent)]"
        >
          <div
            ref={glowRef}
            className="absolute inset-0 opacity-45 dark:opacity-40"
          >
            {lit("scale-x-[5] scale-y-[3.4]")}
          </div>
        </div>
      )}
      {look === "edge" && (
        <div
          ref={edgeRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 [mask-image:radial-gradient(230px_150px_at_var(--at)_0,black_25%,transparent)]"
        >
          {lit("scale-[11]")}
        </div>
      )}
      <div
        ref={ref}
        aria-hidden
        className={cn(
          "rounded-card pointer-events-none absolute inset-x-0 -top-[13px] bottom-0",
          isGlass(look) ? "bg-linear-to-b from-card/45 to-card/75" : "bg-card"
        )}
      />
      {isGlass(look) && (
        <div
          ref={edgeRef}
          aria-hidden
          className="bg-linear-to-b in-[.dark]:from-white/40 in-[.dark]:to-white/5 pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 from-white to-white/40"
        />
      )}
    </>
  );
};

export const isGlass = (look: string) => look === "calm" || look === "crazy";

/** Counts from the last card's total to this one. */
export const useRollingNet = (net: number | undefined) => {
  const [shown, setShown] = useState(() => (wantsCalm() ? null : lastNet));
  useEffect(() => {
    if (net === undefined) return;
    const from = lastNet;
    if (from === null || from === net || wantsCalm()) {
      lastNet = net;
      setShown(null);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function roll(now) {
      const part = Math.min(Math.max((now - start) / 550, 0), 1);
      lastNet = part < 1 ? from + (net - from) * (1 - (1 - part) ** 4) : net;
      setShown(part < 1 ? lastNet : null);
      if (part < 1) frame = requestAnimationFrame(roll);
    });
    return () => cancelAnimationFrame(frame);
  }, [net]);
  return shown ?? net;
};

export default CardShape;
