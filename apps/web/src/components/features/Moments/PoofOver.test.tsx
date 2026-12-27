import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PoofOver from "./PoofOver";

const mocks = vi.hoisted(() => ({ calm: false }));
vi.mock("@repo/wrapped/Banana", () => ({ prefersCalm: () => mocks.calm }));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: { ifAvailable: vi.fn() } },
}));

// One of them is only there to load the letters.
const words = () => screen.getAllByText("Poof!").length;
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("comes after the delay, and lets taps through", () => {
  mocks.calm = false;
  render(<PoofOver delay={700} />);
  wait(699);
  expect(words()).toBe(1);
  wait(1);
  expect(words()).toBe(2);
  expect(document.querySelector(".fixed.pointer-events-none")).not.toBeNull();
});

it("does not come with reduced motion", () => {
  mocks.calm = true;
  render(<PoofOver delay={700} />);
  wait(2000);
  expect(words()).toBe(1);
});
