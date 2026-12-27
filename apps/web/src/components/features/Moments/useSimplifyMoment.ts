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
 * How far the debts are into fewer ones, from when simplifying is turned on, or
 * back into all of them when it is turned off. Show the old ones until `land`.
 * `ready` is when the new ones are there. When no row `leaves`, they land at once.
 */
export const useSimplifyMoment = (
  isSimplified: boolean,
  ready: boolean,
  leaves: boolean
) => {
  const [seen, setSeen] = useState(isSimplified);
  const [phase, setPhase] = useState<SimplifyPhase>();

  let now = phase;
  if (seen !== isSimplified) {
    // Back before anything moved: it could not be changed after all.
    now = phase && phase !== "land" ? undefined : "clear";
    setSeen(isSimplified);
  } else if (phase === "wait" && ready) {
    now = prefersCalm() ? undefined : leaves ? "merge" : "land";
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
  /** Comes out of the row that many places down, or up when negative. */
  | { kind: "new"; inPlace: boolean; rows: number };

/**
 * How many places it is from a row to the closest one that changes, or else to
 * one that is in both lists, or else to the first.
 */
const toClosest = (
  rows: Row[],
  changed: ReadonlySet<number>,
  kept: ReadonlySet<number>
) => {
  const placesOf = (ids: ReadonlySet<number>) =>
    rows.flatMap(({ id }, index) => (ids.has(id) ? [index] : []));
  const targets = [placesOf(changed), placesOf(kept), [0]].find(
    ({ length }) => length > 0
  )!;
  return (id: number) => {
    const index = rows.findIndex((row) => row.id === id);
    const target = targets.reduce((a, b) =>
      Math.abs(b - index) < Math.abs(a - index) ? b : a
    );
    return target - index;
  };
};

/** What happens to each row of one list, by id. */
export const compareRows = (before: Row[], after: Row[]) => {
  const changes = new Map<number, RowChange>();
  const old = new Map(before.map((row) => [row.id, row]));
  const left = new Set(after.map(({ id }) => id));

  for (const { id, balances } of after) {
    const was = old.get(id);
    if (!was) continue;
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

  const gone = before.filter(({ id }) => !left.has(id));
  const added = after.filter(({ id }) => !old.has(id));
  const changed = new Set(changes.keys());
  const none = gone.length === before.length;
  const into = toClosest(before, changed, left);
  const outOf = toClosest(after, changed, new Set(old.keys()));
  for (const { id } of added)
    changes.set(id, {
      kind: "new",
      // With none left, the first one takes the place of what was there.
      inPlace: none && before.length > 0 && id === after[0]!.id,
      rows: outOf(id),
    });
  for (const { id } of gone)
    changes.set(id, {
      kind: "gone",
      rows: into(id),
      stays: none && id === before[0]!.id,
    });

  return changes;
};
