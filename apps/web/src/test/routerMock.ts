import { useSyncExternalStore } from "react";
import { vi } from "vitest";

/**
 * Stands in for a page's own search params:
 * `vi.mock("@tanstack/react-router", () => import("@/test/routerMock"))`
 */
export const router = {
  search: {} as Record<string, unknown>,
  /** Leaving the page. */
  leave: vi.fn(),
};
const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

type Update = {
  /** A function changes this page's own params. */
  search: unknown;
};
export const getRouteApi = () => ({
  useSearch: () => useSyncExternalStore(subscribe, () => router.search),
  useNavigate: () => (update: Update) => {
    const { search } = update;
    if (typeof search !== "function") return router.leave(update);
    router.search = search(router.search);
    listeners.forEach((listener) => listener());
  },
});
export const useNavigate = () => router.leave;
