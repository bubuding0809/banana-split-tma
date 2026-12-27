import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { CLEARS_MS } from "./useConversionMoment";
import {
  compareRows,
  LANDS_MS,
  MERGES_MS,
  useSimplifyMoment,
} from "./useSimplifyMoment";

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

const tick = (ms: number) =>
  act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const start = (on: boolean, leaves = true) =>
  renderHook(({ on, ready }) => useSimplifyMoment(on, ready, leaves), {
    initialProps: { on, ready: false },
  });

it("merges when the drawer is gone and the new debts are there", async () => {
  const { result, rerender } = start(false);
  expect(result.current).toBeUndefined();
  rerender({ on: true, ready: false });
  expect(result.current).toBe("clear");
  await tick(CLEARS_MS);
  expect(result.current).toBe("wait");
  rerender({ on: true, ready: true });
  expect(result.current).toBe("merge");
  await tick(MERGES_MS);
  expect(result.current).toBe("land");
  await tick(LANDS_MS);
  expect(result.current).toBeUndefined();
});

it("does nothing in a group that is simplified already", () => {
  expect(start(true).result.current).toBeUndefined();
});

it("stops when it could not be turned on", () => {
  const { result, rerender } = start(false);
  rerender({ on: true, ready: false });
  rerender({ on: false, ready: false });
  expect(result.current).toBeUndefined();
});

it("goes back the same way, and lands at once when no row leaves", async () => {
  const { result, rerender } = start(true, false);
  rerender({ on: false, ready: true });
  expect(result.current).toBe("clear");
  await tick(CLEARS_MS);
  expect(result.current).toBe("land");
  await tick(LANDS_MS);
  expect(result.current).toBeUndefined();
});

it("stops when it could not be turned off", () => {
  const { result, rerender } = start(true);
  rerender({ on: false, ready: true });
  rerender({ on: true, ready: true });
  expect(result.current).toBeUndefined();
});

const row = (id: number, amount: number) => ({
  id,
  balances: [{ currency: "SGD", amount }],
});

it("sends a row that goes into the closest one that changes", () => {
  const changes = compareRows(
    [row(1, 5), row(2, 10), row(3, 20), row(4, 30)],
    [row(1, 5), row(4, 60), row(5, 1)]
  );
  expect([...changes]).toEqual([
    [4, { kind: "changed", currencies: ["SGD"] }],
    [5, { kind: "new", inPlace: false, rows: -1 }],
    [2, { kind: "gone", rows: 2, stays: false }],
    [3, { kind: "gone", rows: 1, stays: false }],
  ]);
});

it("splits new rows out of the closest one that changes", () => {
  const changes = compareRows(
    [row(1, 5), row(3, 60)],
    [row(1, 5), row(2, 10), row(3, 20), row(4, 30), row(5, 1)]
  );
  expect([2, 4, 5].map((id) => changes.get(id))).toEqual(
    [1, -1, -2].map((rows) => ({ kind: "new", inPlace: false, rows }))
  );
});

it("keeps the place of the first row when all of them go", () => {
  expect(compareRows([row(1, 5), row(2, 5)], []).get(1)).toEqual({
    kind: "gone",
    rows: 0,
    stays: true,
  });
  expect(compareRows([row(1, 5)], [row(2, 5)]).get(2)).toEqual({
    kind: "new",
    inPlace: true,
    rows: 0,
  });
});
