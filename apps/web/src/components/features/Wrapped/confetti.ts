const COLORS = ["#ffe135", "#ff5a3c", "#7ee0a5", "#ffb3d1", "#6cc4ff"];
const PIECES = 90;
/** Seconds between two points of a path. */
const STEP = 0.1;
const between = (from: number, to: number) =>
  from + Math.random() * (to - from);

/** Shoots up, slows down in the air and flutters to below the screen. */
const pathOf = (left: number, top: number) => {
  let x = between(left, left + innerWidth * 0.1);
  let y = top;
  // Towards the middle, so it does not all leave at the sides.
  let vx = between(-0.7, 0.7) * innerWidth + (innerWidth / 2 - x) * 0.8;
  let vy = -between(0.8, 4) * Math.max(top, innerHeight * 0.3);
  // Some are heavier, so it does not come down as one curtain.
  const fall = between(0.045, 0.11) * innerHeight;
  const spin = between(-500, 500);
  const sway = between(0, Math.PI * 2);
  const frames: Keyframe[] = [];
  for (let i = 0, last = false; i < 60 && !last; i++) {
    const t = i * STEP;
    last = y > innerHeight + 20;
    frames.push({
      transform: `translate(${x + 10 * Math.sin(sway + t * 5)}px, ${y}px) rotate(${spin * t}deg) rotateX(${spin * 1.4 * t}deg)`,
    });
    vx *= 0.86;
    vy = vy * 0.86 + fall;
    x += vx * STEP;
    y += vy * STEP;
  }
  return frames;
};

/**
 * One burst from behind the top of `source`, over the whole screen. Only moves
 * by `transform`, so it stays smooth while the page is still loading.
 */
export const burst = (source: Element) => {
  const { left, top, width } = source.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.setAttribute("aria-hidden", "true");
  layer.style.cssText =
    "position:fixed;inset:0;z-index:50;overflow:hidden;pointer-events:none";
  document.body.append(layer);

  const done = Array.from({ length: PIECES }, (_, i) => {
    const piece = document.createElement("i");
    const round = i % 4 === 0;
    piece.style.cssText = `position:absolute;left:0;top:0;width:${round ? 9 : 8}px;height:${round ? 9 : 13}px;border-radius:${round ? 99 : 2}px;background:${COLORS[i % COLORS.length]}`;
    layer.append(piece);
    const frames = pathOf(left + Math.random() * width * 0.9, top);
    return piece.animate(frames, {
      duration: (frames.length - 1) * STEP * 1000,
      delay: Math.random() * 150,
      fill: "both",
    }).finished;
  });
  const stop = () => layer.remove();
  void Promise.allSettled(done).then(stop);
  return stop;
};
