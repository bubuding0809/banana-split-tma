import { expect, it } from "vitest";
import { getDeck, openFrom, setDeck, takeOver, wasSwipedIn } from "./deck";

it("lets the next page go on with a swipe that started on the last one", () => {
  // Two cards on, and a finger already takes it to the third.
  setDeck({ from: -1, offset: 2.4, target: 2 });
  openFrom(-1, -3, 2);

  expect(wasSwipedIn(-3)).toBe(true);
  expect(wasSwipedIn(-2)).toBe(false);
  expect(takeOver(-3)).toBe(true);
  expect(getDeck(-3)).toMatchObject({ from: -3, target: 0 });
  expect(getDeck(-3).offset).toBeCloseTo(0.4);
  // Opened in another way, a page starts with its own card.
  expect(takeOver(-9)).toBe(false);
  expect(getDeck(-9).offset).toBe(0);
});
