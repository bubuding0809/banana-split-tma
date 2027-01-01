import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { getPointerTarget, onPointerTarget } from "./cardPointer";
import SpacePicture from "./SpacePicture";

// Only for the demo, to compare.
const onCool = (listener: () => void) => {
  addEventListener("banana-top", listener);
  return () => removeEventListener("banana-top", listener);
};
export const useIsCool = () =>
  useSyncExternalStore(
    onCool,
    () => (window as { bananaTop?: string }).bananaTop === "cool"
  );

const wantsCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the pointer sticks out of the card, and half of its width. */
const TIP = 13;
const HALF = 20;

interface Picture {
  name: string;
  photoUrl?: string;
}

// What the last card showed. Each page has its own, but it looks like one.
let lastX: number | null = null;
let lastPicture: Picture | null = null;
let lastNet: number | null = null;

const cardPath = (
  width: number,
  height: number,
  radius: number,
  x: number,
  tip: number
) => {
  const r = Math.min(radius, height / 2);
  const left = Math.max(r, x - HALF);
  const right = Math.min(width - r, x + HALF);
  const top = TIP;
  const bottom = TIP + height;
  const arc = `A${r} ${r} 0 0 1`;
  return [
    `M${r} ${top}H${left}`,
    `C${x - (x - left) * 0.45} ${top} ${x - 6} ${top - tip} ${x} ${top - tip}`,
    `C${x + 6} ${top - tip} ${x + (right - x) * 0.45} ${top} ${right} ${top}`,
    `H${width - r}${arc} ${width} ${top + r}V${bottom - r}`,
    `${arc} ${width - r} ${bottom}H${r}${arc} 0 ${bottom - r}V${top + r}`,
    `${arc} ${r} ${top}Z`,
  ].join("");
};

/** The card's shape, lit by the picture that it points at. */
const CardBackdrop = ({ name, photoUrl }: Picture) => {
  const ref = useRef<HTMLDivElement>(null);
  const [before] = useState(lastPicture);
  useEffect(() => {
    lastPicture = { name, photoUrl };
  }, [name, photoUrl]);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    const radius = parseFloat(getComputedStyle(element).borderRadius) || 24;
    // What is left to glide. It moves on top of the strip's own scrolling.
    let away = 0;
    let speed = 0;
    let frame = 0;
    const draw = () => {
      const { left, width, height } = element.getBoundingClientRect();
      const { x, seen } = getPointerTarget();
      lastX = x + away;
      const path = cardPath(
        width,
        height - TIP,
        radius,
        Math.min(Math.max(lastX - left, radius + 12), width - radius - 12),
        TIP * seen
      );
      element.style.clipPath = `path("${path}")`;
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
  }, []);

  const light = (picture: Picture) => (
    <span className="absolute -top-1/4 left-1/2 -translate-x-1/2 scale-[9]">
      <span className="block blur-[9px] saturate-150">
        <SpacePicture {...picture} size={64} />
      </span>
    </span>
  );

  return (
    <div
      ref={ref}
      aria-hidden
      className="bg-card rounded-card pointer-events-none absolute inset-x-0 -top-[13px] bottom-0 overflow-hidden"
    >
      <div className="absolute inset-0 opacity-60 [mask-image:linear-gradient(to_bottom,black,transparent_70%)] dark:opacity-55">
        {before && light(before)}
        <div className="starting:opacity-0 absolute inset-0 transition-opacity duration-500">
          {light({ name, photoUrl })}
        </div>
      </div>
    </div>
  );
};

/** Counts from the last card's total to this one. */
export const useRollingNet = (net: number | undefined, isOn: boolean) => {
  const [shown, setShown] = useState(() => (isOn ? lastNet : null));
  useEffect(() => {
    if (net === undefined) return;
    const from = lastNet;
    if (!isOn || from === null || from === net || wantsCalm()) {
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
  }, [net, isOn]);
  return shown ?? net;
};

export default CardBackdrop;
