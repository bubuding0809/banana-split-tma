import type { Query, QueryClient, QueryKey } from "@tanstack/react-query";
import superjson from "superjson";

const STORAGE_KEY = "tma:remembered";
const MAX_AGE = 30 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 24;
const WRITE_DELAY = 500;

interface Entry {
  key: QueryKey;
  data: unknown;
  at: number;
}
interface Saved {
  version: string;
  userId: number;
  entries: Entry[];
}

const asObject = (value: unknown) =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : undefined;

/**
 * What to keep of an answer, or undefined for nothing.
 *
 * Balances are left out, and so is the list of members: an equal split starts
 * with everyone on it, and an old list would leave out somebody new.
 */
const toKeep = (key: QueryKey, data: unknown, userId: number): unknown => {
  const path = Array.isArray(key[0]) ? key[0].join(".") : "";
  const fields = asObject(data);
  if (!fields) return undefined;
  switch (path) {
    case "category.listByChat":
    case "currency.getSupportedCurrencies":
      return data;
    case "chat.getChat":
      // Phone numbers do not belong in the storage.
      return Array.isArray(fields.members)
        ? {
            ...fields,
            members: fields.members.map((member: object) => ({
              ...member,
              phoneNumber: null,
            })),
          }
        : undefined;
    case "user.getUser": {
      const isMe = Number(fields.id) === userId;
      // Others meet Banana at the door, and that is for the server to say.
      const isIn = fields.botCanMessage === true && Boolean(fields.welcomedAt);
      if (!isMe || !isIn) return undefined;
      return {
        ...fields,
        phoneNumber: null,
        // Without the number, the app would ask for it until the server answers.
        phoneNumberRequested:
          Boolean(fields.phoneNumber) || fields.phoneNumberRequested,
      };
    }
    default:
      return undefined;
  }
};

const read = (version: string, userId: number): Entry[] => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const saved = superjson.parse<Saved>(raw);
    // One phone can have several Telegram accounts.
    if (saved.version !== version || saved.userId !== userId) return [];
    return saved.entries.filter(({ at }) => Date.now() - at < MAX_AGE);
  } catch {
    return [];
  }
};

const isRefusal = ({ state }: Query) => {
  const code = asObject(asObject(state.error)?.data)?.code;
  return code === "FORBIDDEN" || code === "NOT_FOUND";
};

/**
 * Puts the answers of the last visit in the cache, so the app opens with them
 * while it asks again. Then keeps the new ones for the next visit.
 *
 * `version` has to change with the code, which may expect other data.
 */
export const rememberQueries = (
  client: QueryClient,
  { userId, version }: { userId: number; version: string }
) => {
  const cache = client.getQueryCache();
  const entries = new Map<string, Entry>();
  for (const entry of read(version, userId)) {
    // With its real age, so that it counts as old and is asked for again.
    client.setQueryData(entry.key, entry.data, { updatedAt: entry.at });
    const query = cache.find({ queryKey: entry.key, exact: true });
    if (query) entries.set(query.queryHash, entry);
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    if (timer === undefined) return;
    clearTimeout(timer);
    timer = undefined;
    const newest = [...entries.values()]
      .sort((a, b) => b.at - a.at)
      .slice(0, MAX_ENTRIES);
    try {
      const saved: Saved = { version, userId, entries: newest };
      localStorage.setItem(STORAGE_KEY, superjson.stringify(saved));
    } catch {
      // Full or switched off. Then the next visit has to wait as before.
    }
  };
  const onHide = () => document.visibilityState === "hidden" && write();

  const unsubscribe = cache.subscribe((event) => {
    if (event.type !== "updated") return;
    const { query, action } = event;
    if (action.type === "success") {
      const data = toKeep(query.queryKey, query.state.data, userId);
      if (data === undefined) {
        if (!entries.delete(query.queryHash)) return;
      } else {
        entries.set(query.queryHash, {
          key: query.queryKey,
          data,
          at: query.state.dataUpdatedAt,
        });
      }
    } else if (action.type !== "error" || !isRefusal(query)) return;
    else if (!entries.delete(query.queryHash)) return;
    timer ??= setTimeout(write, WRITE_DELAY);
  });
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", write);

  return () => {
    write();
    unsubscribe();
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", write);
  };
};
