import { useEffect, useState } from "react";
import { prefersCalm } from "@repo/wrapped/Banana";
import { CLEARS_MS } from "./useConversionMoment";

/** Rows go into each other, as long as `animate-merge`. */
export const MERGES_MS = 600;
/** The new amounts pop and glow. */
export const LANDS_MS = 1100;

/**
 * `clear`: the drawer goes. `wait`: only when the new debts are not there yet.
 * Then the rows `merge`, and what is left of them `land`s.
 */
export type SimplifyPhase = "clear" | "wait" | "merge" | "land";

const NEXT = {
  clear: [CLEARS_MS, "wait"],
  merge: [MERGES_MS, "land"],
  land: [LANDS_MS, undefined],
} as const;

/**
 * How far the debts are into fewer ones, from when simplifying is turned on.
 * Show the old ones until `land`. `ready` is when the new ones are there.
 */
export const useSimplifyMoment = (isSimplified: boolean, ready: boolean) => {
  const [seen, setSeen] = useState(isSimplified);
  const [phase, setPhase] = useState<SimplifyPhase>();

  let now = phase;
  if (seen !== isSimplified) {
    // Also when it could not be turned on after all.
    now = isSimplified ? "clear" : undefined;
    setSeen(isSimplified);
  } else if (phase === "wait" && ready) {
    now = prefersCalm() ? undefined : "merge";
  }
  if (now !== phase) setPhase(now);

  useEffect(() => {
    if (!phase || phase === "wait") return;
    const [ms, next] = NEXT[phase];
    const timer = setTimeout(() => setPhase(next), ms);
    return () => clearTimeout(timer);
  }, [phase]);

  return now;
};

interface Row {
  id: number;
  balances: { currency: string; amount: number }[];
}

export type RowChange =
  /** Goes into the row that many places down, or up when negative. */
  | { kind: "gone"; rows: number; stays: boolean }
  | { kind: "changed"; currencies: string[] }
  | { kind: "new"; inPlace: boolean };

/** What happens to each row of one list, by id. */
export const compareRows = (before: Row[], after: Row[]) => {
  const changes = new Map<number, RowChange>();
  const old = new Map(before.map((row) => [row.id, row]));
  const left = new Set(after.map(({ id }) => id));

  for (const { id, balances } of after) {
    const was = old.get(id);
    if (!was) {
      changes.set(id, { kind: "new", inPlace: false });
      continue;
    }
    const currencies = balances
      .filter(
        ({ currency, amount }) =>
          !was.balances.some(
            (b) =>
              b.currency === currency && Math.abs(b.amount - amount) < 0.005
          )
      )
      .map(({ currency }) => currency);
    if (currencies.length || balances.length !== was.balances.length)
      changes.set(id, { kind: "changed", currencies });
  }

  // Into the closest row that takes something over, or else that is left.
  const indexes = before.map((_, index) => index);
  const takers = indexes.filter((i) => changes.has(before[i]!.id));
  const targets = takers.length
    ? takers
    : indexes.filter((i) => left.has(before[i]!.id));
  before.forEach(({ id }, index) => {
    if (left.has(id)) return;
    const target = targets.length
      ? targets.reduce((a, b) =>
          Math.abs(b - index) < Math.abs(a - index) ? b : a
        )
      : 0;
    // With none left, the first keeps its place for what comes instead.
    const stays = !targets.length && index === 0;
    changes.set(id, { kind: "gone", rows: target - index, stays });
  });
  const first = after[0];
  if (before.length && !targets.length && first)
    changes.set(first.id, { kind: "new", inPlace: true });

  return changes;
};
