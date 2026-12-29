import { useSyncExternalStore } from "react";
import { closingBehavior } from "@telegram-apps/sdk-react";

/** What the row of something says about its save. */
export type SaveState = "saving" | "saved";

/** Long enough to see that it was saving, also when the server is quick. */
export const MIN_SAVING_MS = 700;
/** As long as `animate-settle` in index.css, and a moment to see the tick. */
export const SAVED_MS = 1800;

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
const notify = () => listeners.forEach((listener) => listener());

let states: ReadonlyMap<string, SaveState> = new Map();
/** What the server has not confirmed yet, and since when. */
const unconfirmed = new Map<string, number>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

const setState = (id: string, state: SaveState | undefined) => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  const next = new Map(states);
  if (state) next.set(id, state);
  else next.delete(id);
  states = next;
  notify();
};
const setStateLater = (
  id: string,
  state: SaveState | undefined,
  ms: number,
  then?: () => void
) =>
  timers.set(
    id,
    setTimeout(() => {
      setState(id, state);
      then?.();
    }, ms)
  );

/** For the row to show. Goes on for a moment after the server confirmed it. */
export const useSaveState = (id: string) =>
  useSyncExternalStore(subscribe, () => states.get(id));

/** Another change has to wait until the server knows this one. */
export const useIsSaving = (id: string) =>
  useSyncExternalStore(subscribe, () => unconfirmed.has(id));

interface PendingChange<Row> {
  chatId: number;
  row: Row;
}

/**
 * One kind of thing that shows changes the server has not confirmed yet. They
 * lie over the list instead of in the query cache, because the list refreshes
 * when its page opens, and an answer from before the save would take the
 * change away. IDs are unique across kinds.
 */
export const createPendingChanges = <Row>() => {
  let pending: ReadonlyMap<string, PendingChange<Row>> = new Map();

  const set = (id: string, change: PendingChange<Row> | undefined) => {
    const next = new Map(pending);
    if (change) {
      next.set(id, change);
      unconfirmed.set(id, Date.now());
    } else {
      next.delete(id);
      unconfirmed.delete(id);
    }
    pending = next;
    setState(id, change && "saving");

    // Closing the app can stop a save on its way, so Telegram asks first.
    if (unconfirmed.size > 0) {
      if (!closingBehavior.isMounted()) closingBehavior.mount.ifAvailable();
      closingBehavior.enableConfirmation.ifAvailable();
    } else closingBehavior.disableConfirmation.ifAvailable();
  };

  /** The server has it: the row is no guess any more, and says so shortly. */
  const confirm = (id: string) => {
    const spent = Date.now() - (unconfirmed.get(id) ?? 0);
    set(id, undefined);
    setState(id, "saving");
    setStateLater(id, "saved", Math.max(0, MIN_SAVING_MS - spent), () =>
      setStateLater(id, undefined, SAVED_MS)
    );
  };

  const usePending = () => useSyncExternalStore(subscribe, () => pending);

  return { set, confirm, usePending };
};
