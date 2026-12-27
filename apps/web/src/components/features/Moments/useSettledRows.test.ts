import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { SETTLED_MS, useSettledRows } from "./useSettledRows";

const [alex, sam, priya] = ["alex", "sam", "priya"].map((id) => ({ id }));
const start = () =>
  renderHook(({ rows }) => useSettledRows(rows, ({ id }) => id), {
    initialProps: { rows: [alex, sam, priya] },
  });
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

it("keeps a settled row in its place until it has ticked itself off", async () => {
  const { result, rerender } = start();
  act(() => result.current.settle(sam, Promise.resolve()));
  rerender({ rows: [alex, priya] });
  expect(result.current.shown).toEqual([alex, sam, priya]);
  expect(result.current.isSettled(sam)).toBe(true);
  expect(result.current.isSettled(alex)).toBe(false);
  await wait(SETTLED_MS);
  expect(result.current.shown).toEqual([alex, priya]);
});

it("does not bring the row back while the new data is on its way", async () => {
  const { result, rerender } = start();
  let refreshed = () => {};
  act(() =>
    result.current.settle(sam, new Promise<void>((done) => (refreshed = done)))
  );
  await wait(SETTLED_MS * 3);
  expect(result.current.isSettled(sam)).toBe(true);
  rerender({ rows: [alex, priya] });
  await act(async () => refreshed());
  expect(result.current.shown).toEqual([alex, priya]);
});

it("keeps the order when two are settled at once", () => {
  const { result, rerender } = start();
  act(() => result.current.settle(sam, Promise.resolve()));
  act(() => result.current.settle(alex, Promise.resolve()));
  rerender({ rows: [priya] });
  expect(result.current.shown).toEqual([alex, sam, priya]);
});

it("knows a row that moved from one that is settled", () => {
  const { result } = start();
  act(() => result.current.settle(sam, Promise.resolve(), true));
  act(() => result.current.settle(alex, Promise.resolve()));
  expect(result.current.isMoved(sam)).toBe(true);
  expect(result.current.isMoved(alex)).toBe(false);
});
