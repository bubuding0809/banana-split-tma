import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { NewFeature } from "@repo/wrapped";
import Banana, { prefersCalm } from "@repo/wrapped/Banana";
import { FILMS } from "./films";
import "./film.css";

/** The part that is seen, in the pixels of a phone. */
const VIEW = { width: 430, height: 478 };
/** The phone in it. Shorter than a real one, so sheets are close to the top. */
const PHONE = { width: 390, height: 600 };
const FAR = { x: PHONE.width / 2, y: 150, zoom: 0.86, turn: -2 };
/** The finger lands this long before the next step shows what it did. */
const PRESS_MS = 260;

interface Point {
  x: number;
  y: number;
}

/**
 * Where it is on the phone once everything stands still. A wide row says with
 * `data-aim` which part of it to point at.
 */
const middleOf = (phone: HTMLElement, name: string): Point | null => {
  const named = phone.querySelector<HTMLElement>(`[data-at="${name}"]`);
  const element = named?.querySelector<HTMLElement>("[data-aim]") ?? named;
  if (!element) return null;
  let x = element.offsetWidth / 2;
  let y = element.offsetHeight / 2;
  let node: HTMLElement | null = element;
  while (node && node !== phone) {
    x += node.offsetLeft;
    // Offsets leave out how far the page is scrolled.
    y += node.offsetTop - Number(node.dataset.scrolled ?? 0);
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

/** Close to a spot, without looking past the edges of the phone. */
const closeTo = (spot: Point, zoom: number) => {
  const half = VIEW.height / 2 / zoom;
  const side = Math.max(0, PHONE.width / 2 - VIEW.width / 2 / zoom);
  const middle = PHONE.width / 2;
  return {
    x: Math.min(middle + side, Math.max(middle - side, spot.x)),
    y: Math.min(PHONE.height - half, Math.max(half - 24, spot.y)),
    zoom,
    turn: 0,
  };
};

/**
 * Shows how to use a feature, over and over, on the real screens: they are
 * made of the same components as the app, with made-up people. Nothing is a
 * picture, so it is sharp on every phone. Fills its parent.
 */
const FeatureFilm = ({ feature }: { feature: NewFeature }) => {
  const { banana, steps, Screen } = FILMS[feature];
  const [step, setStep] = useState(() =>
    prefersCalm() ? steps.length - 1 : 0
  );
  const [scale, setScale] = useState(0);
  const [camera, setCamera] = useState(FAR);
  const [finger, setFinger] = useState<Point | null>(null);
  const [pressed, setPressed] = useState(false);
  const [flight, setFlight] = useState<{ from: Point; to: Point } | null>(null);
  const view = useRef<HTMLDivElement>(null);
  const phone = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = view.current;
    if (!element) return;
    const fit = () =>
      setScale(
        Math.min(
          element.clientWidth / VIEW.width,
          element.clientHeight / VIEW.height
        )
      );
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useLayoutEffect(() => {
    const now = steps[step];
    if (!now || !phone.current) return;
    const spotOf = (name?: string) =>
      name && phone.current ? middleOf(phone.current, name) : null;
    const spot = spotOf(now.look ?? now.tap);
    const close = spot && closeTo(spot, now.zoom ?? 1.12);
    const goThere = () => {
      if (close) setCamera(close);
      setFinger(spotOf(now.tap));
    };
    setPressed(false);
    if (now.far) setCamera(FAR);
    // First what happens at the top of the screen, then what to tap.
    if (now.fromMs) {
      setFinger(null);
      if (close) setCamera(closeTo({ x: 0, y: 0 }, close.zoom));
    } else if (!now.far) goThere();
    else setFinger(null);
    const later = now.fromMs && setTimeout(goThere, now.fromMs);
    const from = spotOf(now.fly?.from);
    const to = spotOf(now.fly?.to);
    setFlight(from && to ? { from, to } : null);
    return () => {
      if (later) clearTimeout(later);
    };
  }, [step, steps]);

  useEffect(() => {
    const now = steps[step];
    if (!now || prefersCalm()) return;
    const next = setTimeout(() => setStep((step + 1) % steps.length), now.ms);
    const press = setTimeout(() => {
      if (!now.tap) return;
      setPressed(true);
      phone.current
        ?.querySelector(`[data-at="${now.tap}"]`)
        ?.animate(
          { scale: ["1", "0.95", "1.02", "1"] },
          { duration: 420, easing: "ease-out" }
        );
    }, now.ms - PRESS_MS);
    return () => {
      clearTimeout(next);
      clearTimeout(press);
    };
  }, [step, steps]);

  return (
    <div ref={view} aria-hidden inert className="film">
      <div
        className="film-view"
        style={{ ...VIEW, transform: `translate(-50%, -50%) scale(${scale})` }}
      >
        <div
          className="film-world"
          style={{
            width: PHONE.width,
            transform: `translate(${VIEW.width / 2}px, ${VIEW.height / 2}px) scale(${camera.zoom}) rotate(${camera.turn}deg) translate(${-camera.x}px, ${-camera.y}px)`,
          }}
        >
          <div className="film-banana">
            <Banana name={banana} />
          </div>
          <div
            ref={phone}
            className="film-phone bg-background text-foreground"
            style={PHONE}
          >
            <Screen step={step} />
          </div>
          {flight && (
            <div
              key={step}
              className="film-flight"
              style={{
                left: flight.to.x,
                top: flight.to.y,
                ["--from-x" as string]: `${flight.from.x - flight.to.x}px`,
                ["--from-y" as string]: `${flight.from.y - flight.to.y}px`,
              }}
            >
              <span>{steps[step]?.fly?.what}</span>
            </div>
          )}
          <div
            className="film-finger"
            style={{
              opacity: finger ? 1 : 0,
              transform: finger
                ? `translate(${finger.x}px, ${finger.y}px)`
                : `translate(${PHONE.width}px, ${PHONE.height - 60}px)`,
            }}
          >
            {pressed && <span className="film-ring" />}
            <svg viewBox="0 0 48 60" data-pressed={pressed || undefined}>
              <path
                d="M13 7c0-6 9-6 9 0v18c1-4 8-3 8 1 1-3 8-2 8 2 2-3 7-1 7 3v12c0 9-6 15-15 15h-3c-6 0-9-3-12-8L4 37c-3-5 3-9 7-5l2 3z"
                fill="#ffe135"
                stroke="#1c1606"
                strokeWidth="3"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FeatureFilm;
