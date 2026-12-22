import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { PRESS_SPRING, RELEASE_SPRING, springToLinear } from "./spring";

const css = readFileSync(
  new URL("../styles/globals.css", import.meta.url),
  "utf8"
).replace(/\s+/g, "");

describe("springToLinear", () => {
  it.each([
    ["press", PRESS_SPRING, 473],
    ["release", RELEASE_SPRING, 1267],
  ])("matches the %s token in globals.css", (name, config, ms) => {
    const { easing, ms: actual } = springToLinear(config);
    expect(actual).toBe(ms);
    expect(css).toContain(`--ease-${name}:${easing.replace(/\s+/g, "")};`);
    expect(css).toContain(`scale${ms}msvar(--ease-${name})`);
  });

  it("starts at 0, ends at 1 and overshoots", () => {
    const points = springToLinear(RELEASE_SPRING)
      .easing.slice("linear(".length, -1)
      .split(", ")
      .map(Number);
    expect(points[0]).toBe(0);
    expect(points.at(-1)).toBe(1);
    expect(Math.max(...points)).toBeGreaterThan(1.2);
  });

  it("refuses springs that never overshoot", () => {
    expect(() =>
      springToLinear({ mass: 1, stiffness: 100, damping: 40 })
    ).toThrow(RangeError);
  });
});
