import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { CATEGORIES, MEMBERS, type Person } from "./data";
import type { Params } from "./shell";

/** In-memory stand-in for the server, so edits on a sub page show up on the hub. */
export interface SettingsCategory {
  id: string;
  emoji: string;
  title: string;
  custom: boolean;
  hidden: boolean;
}
export interface Token {
  id: string;
  name: string;
  prefix: string;
  created: string;
}
export interface Alerts {
  expense: boolean;
  update: boolean;
  settlement: boolean;
  transfer: boolean;
}
interface State {
  members: Person[];
  currency: string;
  privateCurrency: string;
  baseCurrency: string;
  categories: SettingsCategory[];
  customOrder: boolean;
  agent: boolean;
  alerts: Alerts;
  reminder: { enabled: boolean; day: string; time: string; zone: string };
  phone: string | null;
  tokens: Token[];
  /** Shown once, right after a token is created. */
  newKey: string | null;
}

const custom = (
  id: string,
  emoji: string,
  title: string,
  hidden = false
): SettingsCategory => ({ id, emoji, title, hidden, custom: true });

let state: State = {
  members: MEMBERS,
  currency: "SGD",
  privateCurrency: "SGD",
  baseCurrency: "SGD",
  categories: [
    ...CATEGORIES.map(({ id, emoji, title }) => ({
      id,
      emoji,
      title,
      custom: false,
      hidden: false,
    })),
    custom("gym", "🏋️", "Gym"),
    custom("bali", "🏝️", "Bali Trip"),
    custom("pets", "🐶", "Pets", true),
  ],
  customOrder: true,
  agent: true,
  alerts: { expense: true, update: false, settlement: true, transfer: true },
  reminder: {
    enabled: true,
    day: "sunday",
    time: "21:00",
    zone: "Asia/Singapore",
  },
  phone: null,
  tokens: [
    {
      id: "t1",
      name: "CLI on Macbook",
      prefix: "example-token-12",
      created: "02/12/2026",
    },
    {
      id: "t2",
      name: "Trip planner agent",
      prefix: "example-token-56",
      created: "11/12/2026",
    },
  ],
  newKey: null,
};

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};
export const getSettings = () => state;
export const updateSettings = (patch: Partial<State>) => {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
};
export const useSettings = () => useSyncExternalStore(subscribe, getSettings);

/** Base categories first, then custom ones, nothing hidden. */
export const defaultOrder = (
  categories: SettingsCategory[]
): SettingsCategory[] => {
  const rank = (item: SettingsCategory) =>
    item.custom
      ? CATEGORIES.length
      : CATEGORIES.findIndex(({ id }) => id === item.id);
  return [...categories]
    .sort((a, b) => rank(a) - rank(b))
    .map((item) => ({ ...item, hidden: false }));
};

/** `?private=1` in the URL opens the private-chat variant directly. */
export const isPrivate = (params: Params) =>
  params.private === true ||
  new URLSearchParams(location.search).has("private");

/** Fakes a server round trip. Cancelled if the page goes away first. */
export const useBusy = () => {
  const [busy, setBusy] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const run = useCallback((done: () => void) => {
    setBusy(true);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      setBusy(false);
      done();
    }, 600);
  }, []);
  return [busy, run] as const;
};

export const formatTime = (time: string) => {
  const [hours = "0", minutes = "00"] = time.split(":");
  const hour = Number(hours);
  const suffix = hour >= 12 ? "pm" : "am";
  return `${hour % 12 || 12}${minutes === "00" ? "" : `:${minutes}`}${suffix}`;
};
export const capitalize = (text: string) =>
  text.charAt(0).toUpperCase() + text.slice(1);
