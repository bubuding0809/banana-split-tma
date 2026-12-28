import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SplitModeType } from "./AddExpenseForm.type";
import SplitPicture from "./SplitPicture";

const draw = (
  mode: SplitModeType,
  opens: "when-checked" | "on-mount" = "on-mount"
) => {
  const { container } = render(<SplitPicture mode={mode} opens={opens} />);
  return {
    svg: container.querySelector("svg")!,
    pieces: [...container.querySelectorAll("[data-loose]")],
  };
};

describe("SplitPicture", () => {
  afterEach(cleanup);

  it.each([
    ["EQUAL", 4],
    ["SHARES", 3],
    ["EXACT", 7],
  ] as const)("draws %s in %i pieces", (mode, count) => {
    expect(draw(mode).pieces).toHaveLength(count);
  });

  it("shows a percentage like shares", () => {
    expect(draw("PERCENTAGE").svg.innerHTML).toBe(draw("SHARES").svg.innerHTML);
  });

  it("comes apart by itself only when asked to", () => {
    const comesApart = "motion-safe:animate-come-apart";
    for (const piece of draw("EQUAL", "on-mount").pieces)
      expect(piece.classList.contains(comesApart)).toBe(true);
    for (const piece of draw("EQUAL", "when-checked").pieces)
      expect(piece.classList.contains(comesApart)).toBe(false);
  });

  it("is hidden from screen readers", () => {
    expect(draw("EXACT").svg.getAttribute("aria-hidden")).toBe("true");
  });
});
