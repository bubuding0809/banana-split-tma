import {
  retrieveLaunchParams,
  useLaunchParams,
} from "@telegram-apps/sdk-react";
import type { inferRouterInputs } from "@trpc/server";
import { useCallback, useEffect, useRef } from "react";
import type { AppRouter } from "@dko/trpc";
import type { SceneId } from "@repo/wrapped";
import { trpc } from "@/utils/trpc";
import { lastOpened } from "./opened";

type Event =
  inferRouterInputs<AppRouter>["wrapped"]["countWrapped"]["events"][number];

const isFromMessage = (startParam = "") => /^wrapped\d*$/.test(startParam);

const keyOf = (year: number) => `wrapped-counted-${year}`;
const load = (year: number): string[] => {
  try {
    return JSON.parse(localStorage.getItem(keyOf(year)) ?? "[]") as string[];
  } catch {
    return [];
  }
};

const hasOpen = (events: Iterable<string>) =>
  [...events].some((event) => event.startsWith("open:"));

/** What this phone told, by year. Here, because two places count at once. */
const told = new Map<number, Set<string>>();
const toldIn = (year: number) => {
  const events = told.get(year) ?? new Set(load(year));
  told.set(year, events);
  return events;
};

/** Tells things once per phone, and without saying who. */
const useCount = (year: number) => {
  // Not on `mutate` itself: that forgets them when the page closes, and when
  // the next one starts.
  const { mutate } = trpc.wrapped.countWrapped.useMutation({
    onSuccess: (_, { events }) => {
      try {
        localStorage.setItem(
          keyOf(year),
          JSON.stringify([...new Set([...load(year), ...events])])
        );
      } catch {
        // Then it counts again next time.
      }
    },
    // Next time, then.
    onError: (_, { events }) => {
      for (const event of events) toldIn(year).delete(event);
    },
  });

  return useCallback(
    (...events: Event[]) => {
      const known = toldIn(year);
      const fresh = events.filter((event) => !known.has(event));
      if (!fresh.length) return;
      for (const event of fresh) known.add(event);
      mutate({ events: fresh });
    },
    [mutate, year]
  );
};

/** The only year that people could open before we counted. */
const FIRST_YEAR = 2026;
const FIRST_YEAR_ENDS = Date.UTC(2027, 1, 1);

/**
 * Counts people who opened theirs before we began to count. For the whole app,
 * as they may not open it again. Can go after January 2027.
 */
export const useEarlierOpen = () => {
  const count = useCount(FIRST_YEAR);
  useEffect(() => {
    if (
      lastOpened() === FIRST_YEAR &&
      Date.now() < FIRST_YEAR_ENDS &&
      // Those who come for it count over there.
      !isFromMessage(retrieveLaunchParams().startParam) &&
      !location.pathname.startsWith("/wrapped") &&
      !hasOpen(toldIn(FIRST_YEAR))
    )
      count("open:before");
  }, [count]);
};

/** Counts how far people get. `story` is there once it is final. */
export const useWrappedCounts = (
  year: number,
  story: SceneId[] | undefined
) => {
  const { startParam } = useLaunchParams();
  const count = useCount(year);
  const scene = useRef<SceneId>("cover");

  useEffect(() => {
    if (hasOpen(toldIn(year))) return;
    count(isFromMessage(startParam) ? "open:message" : "open:card");
  }, [count, startParam, year]);

  useEffect(() => {
    if (story) count(...story.map((id): Event => `has:${id}`));
  }, [count, story]);

  const onScene = useCallback(
    (id: SceneId) => {
      scene.current = id;
      count(`seen:${id}`);
    },
    [count]
  );
  const onShare = useCallback(
    () => count("share", `share:${scene.current}`),
    [count]
  );
  return { onScene, onShare };
};
