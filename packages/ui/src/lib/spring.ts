export interface SpringConfig {
  mass: number;
  stiffness: number;
  damping: number;
}

/** Samples an underdamped spring into a CSS `linear()` easing. */
export const springToLinear = (
  { mass, stiffness, damping }: SpringConfig,
  steps = 32
) => {
  const w = Math.sqrt(stiffness / mass);
  const z = damping / (2 * Math.sqrt(stiffness * mass));
  if (z >= 1) throw new RangeError("springToLinear needs a damping ratio < 1");
  const wd = w * Math.sqrt(1 - z * z);
  // Settled once the envelope is under 0.1%.
  const seconds = Math.log(1000) / (z * w);
  const points = Array.from({ length: steps + 1 }, (_, i) => {
    if (i === steps) return "1";
    const t = (i / steps) * seconds;
    const x =
      1 -
      Math.exp(-z * w * t) *
        (Math.cos(wd * t) + ((z * w) / wd) * Math.sin(wd * t));
    return String(Number(x.toFixed(3)));
  });
  return {
    easing: `linear(${points.join(", ")})`,
    ms: Math.round(seconds * 1000),
  };
};

/** Measured from Telegram for iOS. Mirrored as tokens in globals.css. */
export const PRESS_SPRING: SpringConfig = {
  mass: 1.36,
  stiffness: 568,
  damping: 39.7,
};
export const RELEASE_SPRING: SpringConfig = {
  mass: 2,
  stiffness: 460,
  damping: 21.8,
};
