import { useSyncExternalStore } from "react";
import type { ExpenseTransaction } from "@/types/transaction.types";

/**
 * What just happened to one transaction, for the list to show on its row. The
 * form or the details say what it is, and the list does the rest. Outside
 * React, because the form is gone by the time the list is there.
 */
export interface RowMoment {
  id: string;
  kind: "new" | "edited" | "deleted";
  /** An edited expense, as it was. */
  before?: ExpenseTransaction;
}

let moment: RowMoment | undefined;
const listeners = new Set<() => void>();

export const setRowMoment = (next: RowMoment | undefined) => {
  moment = next;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useRowMoment = () => useSyncExternalStore(subscribe, () => moment);

/** Until a deleted row is off the screen. As long as `animate-toss`. */
export const TOSS_MS = 960;

/**
 * Throws the row of a deleted transaction off the list. Take it out of the data
 * after that. The moment stays, so the row cannot flash back in between.
 */
export const tossRow = (id: string) => {
  setRowMoment({ id, kind: "deleted" });
  return new Promise<void>((resolve) => setTimeout(resolve, TOSS_MS));
};
