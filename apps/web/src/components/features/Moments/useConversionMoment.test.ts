import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  ABSORBS_MS,
  CLEARS_MS,
  useConversionMoment,
} from "./useConversionMoment";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const tick = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

it("shows the old balances until one currency is in the other", async () => {
  const { result, rerender } = renderHook(
    ({ balances }) => useConversionMoment(balances),
    { initialProps: { balances: "300 THB" } }
  );
  act(() => result.current.hold());
  rerender({ balances: "8 EUR" });
  expect(result.current.shown).toBe("300 THB");

  const pair = { from: "THB", to: "EUR" };
  act(() => void result.current.play(pair, Promise.resolve()));
  await tick(CLEARS_MS);
  expect(result.current.step).toEqual({ ...pair, phase: "absorb" });
  expect(result.current.shown).toBe("300 THB");
  await tick(ABSORBS_MS);
  expect(result.current.step).toEqual({ ...pair, phase: "land" });
  expect(result.current.shown).toBe("8 EUR");
  await tick(1000);
  expect(result.current.step).toBeUndefined();
});

it("goes back to what is true when it fails", () => {
  const { result, rerender } = renderHook(
    ({ balances }) => useConversionMoment(balances),
    { initialProps: { balances: "a" } }
  );
  act(() => result.current.hold());
  rerender({ balances: "b" });
  act(() => result.current.release());
  expect(result.current.shown).toBe("b");
});
