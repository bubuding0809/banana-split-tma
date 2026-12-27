import { useState } from "react";

/** When the row goes up in smoke. Matches `vanish` in index.css. */
export const POOF_MS = 700;
/** Until the smoke is gone too. */
export const SETTLED_MS = 1340;

interface Settled<Row> {
  row: Row;
  index: number;
}

/**
 * Keeps a debt in its list for a moment after it is settled, so its row can
 * tick itself off. New data usually comes sooner, and has it no more.
 */
export const useSettledRows = <Row>(
  rows: Row[],
  keyOf: (row: Row) => string | number
) => {
  const [settled, setSettled] = useState<Settled<Row>[]>([]);
  const isSettled = (row: Row) =>
    settled.some((other) => keyOf(other.row) === keyOf(row));

  const shown = rows.filter((row) => !isSettled(row));
  [...settled]
    .sort((a, b) => a.index - b.index)
    .forEach(({ row, index }) => shown.splice(index, 0, row));

  /** `refreshed` is when the new data is there. */
  const settle = (row: Row, refreshed: Promise<unknown>) => {
    const entry = {
      row,
      index: shown.findIndex((other) => keyOf(other) === keyOf(row)),
    };
    const done = () =>
      setSettled((all) => all.filter((other) => other !== entry));
    setSettled((all) => [...all, entry]);
    void Promise.allSettled([
      refreshed,
      new Promise((resolve) => setTimeout(resolve, SETTLED_MS)),
    ]).then(done);
  };

  return { shown, isSettled, settle };
};
