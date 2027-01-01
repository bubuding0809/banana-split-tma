import { expect, it } from "vitest";
import { ringWidth, shortAmount } from "./amounts";

it.each([
  [0, null],
  [0.004, null],
  [0.4, "+<1"],
  [118.4, "+118"],
  [-74.6, "−75"],
  [999.6, "+1k"],
  [-1249, "−1.2k"],
  [9960, "+10k"],
  [23400, "+23k"],
  [999600, "+1M"],
  [-2500000, "−2.5M"],
])("writes %s as %s", (net, text) => expect(shortAmount(net)).toBe(text));

it("is thickest for the biggest amount", () => {
  expect(ringWidth(-200, 200)).toBe(5.5);
  expect(ringWidth(100, 200)).toBe(3.75);
  expect(ringWidth(0, 0)).toBe(2);
});
