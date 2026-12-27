import { useSyncExternalStore } from "react";

/**
 * A new expense or payment, which the list has yet to welcome. The form says
 * which one it is, and the list does the rest. Outside React, because the form
 * is gone by the time the list is there.
 */
let landingId: string | undefined;
const listeners = new Set<() => void>();

export const setLandingId = (id: string | undefined) => {
  landingId = id;
  listeners.forEach((listener) => listener());
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const useLandingId = () =>
  useSyncExternalStore(subscribe, () => landingId);
