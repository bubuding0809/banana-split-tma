import { prefersCalm } from "@repo/wrapped/Banana";

const GLIDE = "cubic-bezier(0.65, 0, 0.2, 1)";
const SETTLE = "cubic-bezier(0.23, 1, 0.32, 1)";
const GLIDE_MS = 950;
const WAIT_MS = 900;
const PUFF = ["#ffde3d", "#ff5a3c", "#4f86f7", "#ff9ec6", "#1faa74"];

const fade = (element: Element, duration: number) =>
  element.animate(
    { opacity: [getComputedStyle(element).opacity, "0"] },
    { duration, easing: "ease-out", fill: "forwards" }
  ).finished;

const middle = (element: Element) => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { x: left + width / 2, y: top + height / 2, width };
};

/** The small Banana on the page behind, or else the picture at its top. */
const findSpot = () =>
  ["banana", "picture"]
    .map((name) => document.querySelector(`[data-lands="${name}"]`))
    .find((spot) => {
      const { top, bottom, width } = spot?.getBoundingClientRect() ?? {};
      return width && top! >= 0 && bottom! <= innerHeight;
    });

const waitForSpot = async () => {
  const end = performance.now() + WAIT_MS;
  let spot = findSpot();
  while (!spot && performance.now() < end) {
    await new Promise(requestAnimationFrame);
    spot = findSpot();
  }
  return spot;
};

const puff = (x: number, y: number) => {
  for (let i = 0; i < 7; i++) {
    const dot = document.createElement("i");
    dot.style.cssText = `position:fixed;z-index:101;width:9px;height:9px;border-radius:50%;pointer-events:none;left:${x - 4.5}px;top:${y - 4.5}px;background:${PUFF[i % PUFF.length]}`;
    document.body.append(dot);
    const angle = (i / 7) * Math.PI * 2 - 0.4;
    const reach = i % 2 ? 44 : 34;
    const [dx, dy] = [Math.cos(angle) * reach, Math.sin(angle) * reach];
    void dot
      .animate(
        {
          transform: [
            "scale(0.6)",
            `translate(${dx}px, ${dy}px)`,
            `translate(${dx * 1.2}px, ${dy * 1.2 + 8}px) scale(0.3)`,
          ],
          opacity: [1, 1, 0],
        },
        { duration: 620, easing: SETTLE, fill: "both" }
      )
      .finished.finally(() => dot.remove());
  }
};

/**
 * The poster closes in around Banana, who gets small and lands on the page
 * behind it. Without a place to land, or without movement, it only fades.
 */
export const leave = async (poster: HTMLElement) => {
  poster.style.pointerEvents = "none";
  const spot = prefersCalm() ? undefined : await waitForSpot();
  const banana = poster.querySelector("[data-banana]");
  if (!spot || !banana) return void (await fade(poster, 450));

  const from = middle(banana);
  const to = middle(spot);
  poster
    .querySelectorAll("[data-goes]")
    .forEach((part) => void fade(part, part.matches(".wr-floor") ? 420 : 220));
  // The cards of the page come up one after the other.
  spot
    .closest("[data-slot=screen]")
    ?.querySelectorAll(":scope > section, :scope > [data-slot=section]")
    .forEach((card, i) =>
      card.animate(
        { opacity: [0, 1], transform: ["translateY(14px)", "none"] },
        {
          duration: 480,
          delay: 240 + Math.min(i, 5) * 70,
          easing: SETTLE,
          fill: "backwards",
        }
      )
    );
  const glide: KeyframeAnimationOptions = {
    duration: GLIDE_MS,
    easing: GLIDE,
    fill: "both",
  };
  banana.animate(
    {
      transform: [
        "none",
        `translate(${to.x - from.x}px, ${to.y - from.y}px) scale(${to.width / from.width})`,
      ],
    },
    glide
  );
  const all = Math.hypot(innerWidth, innerHeight);
  await poster.animate(
    {
      clipPath: [
        `circle(${all}px at ${from.x}px ${from.y}px)`,
        `circle(${to.width * 0.62}px at ${to.x}px ${to.y}px)`,
      ],
    },
    glide
  ).finished;
  spot.animate(
    { transform: ["scale(1)", "scale(1.18)", "scale(1)"] },
    { duration: 420, easing: "ease-out" }
  );
  puff(to.x, to.y);
  await fade(poster, 260);
};
