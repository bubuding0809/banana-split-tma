import { useLaunchParams } from "@telegram-apps/sdk-react";
import type { inferRouterInputs } from "@trpc/server";
import { useCallback, useEffect, useRef } from "react";
import type { AppRouter } from "@dko/trpc";
import type { SceneId } from "@repo/wrapped";
import { trpc } from "@/utils/trpc";

type Event =
  inferRouterInputs<AppRouter>["wrapped"]["countWrapped"]["events"][number];

const keyOf = (year: number) => `wrapped-counted-${year}`;
const load = (year: number): string[] => {
  try {
    return JSON.parse(localStorage.getItem(keyOf(year)) ?? "[]") as string[];
  } catch {
    return [];
  }
};

/**
 * Counts how far people get, without saying who. This phone remembers what it
 * told, so that each thing counts once. `story` is there once it is final.
 */
export const useWrappedCounts = (
  year: number,
  story: SceneId[] | undefined
) => {
  const { startParam } = useLaunchParams();
  const told = useRef<Set<string>>(null);
  const scene = useRef<SceneId>("cover");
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
      for (const event of events) told.current?.delete(event);
    },
  });

  const count = useCallback(
    (...events: Event[]) => {
      const known = (told.current ??= new Set(load(year)));
      const fresh = events.filter((event) => !known.has(event));
      if (!fresh.length) return;
      for (const event of fresh) known.add(event);
      mutate({ events: fresh });
    },
    [mutate, year]
  );

  useEffect(() => {
    if (load(year).some((event) => event.startsWith("open:"))) return;
    count(/^wrapped\d*$/.test(startParam ?? "") ? "open:message" : "open:card");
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
