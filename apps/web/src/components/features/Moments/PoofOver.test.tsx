import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PoofOver from "./PoofOver";

const mocks = vi.hoisted(() => ({ calm: false }));
vi.mock("@repo/wrapped/Banana", () => ({ prefersCalm: () => mocks.calm }));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: { ifAvailable: vi.fn() } },
}));

const onPoof = vi.fn();
const cloud = () => document.querySelector(".fixed.pointer-events-none");
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
  mocks.calm = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("comes together with what it hides", () => {
  render(<PoofOver delay={700} onPoof={onPoof} />);
  wait(699);
  expect(cloud()).toBeNull();
  expect(onPoof).not.toHaveBeenCalled();
  wait(1);
  expect(cloud()).not.toBeNull();
  expect(onPoof).toHaveBeenCalledOnce();
});

it("does not come with reduced motion", () => {
  mocks.calm = true;
  render(<PoofOver delay={700} onPoof={onPoof} />);
  wait(2000);
  expect(cloud()).toBeNull();
  expect(onPoof).not.toHaveBeenCalled();
});
