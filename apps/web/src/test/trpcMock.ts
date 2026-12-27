import { vi } from "vitest";

/**
 * A stand-in for `trpc`. Procedures are found by path, like "chat.getMembers".
 * Queries without an entry stay loading. Unknown mutations fail the test.
 */
export const createTrpcMock = () => {
  const queries: Record<string, unknown> = {};
  const mutations: Record<string, (input: unknown) => unknown> = {};
  const invalidated: string[] = [];

  const useQuery =
    (path: string) => (_: unknown, options?: { enabled?: boolean }) => {
      const loaded = path in queries && options?.enabled !== false;
      return {
        data: loaded ? queries[path] : undefined,
        status: loaded ? "success" : "pending",
        isLoading: !loaded,
        isPending: !loaded,
        isError: false,
        error: null,
      };
    };
  const useMutation =
    (path: string) =>
    (options?: {
      onSuccess?: (result: unknown) => void;
      onError?: (error: Error) => void;
    }) => {
      const mutateAsync = async (input: unknown) => {
        const run = mutations[path];
        if (!run) throw new Error(`No mutation ${path}`);
        const result = await run(input);
        options?.onSuccess?.(result);
        return result;
      };
      return {
        isPending: false,
        mutateAsync,
        mutate: (input: unknown) =>
          void mutateAsync(input).catch((error: Error) =>
            options?.onError?.(error)
          ),
      };
    };

  const at = (path: string[]): unknown =>
    new Proxy(() => {}, {
      get: (_, key) => {
        const name = path.join(".");
        if (key === "useQuery") return useQuery(name);
        if (key === "useMutation") return useMutation(name);
        if (key === "usePrefetchQuery") return () => {};
        if (key === "useUtils") return () => utils;
        if (key === "invalidate")
          return async () => void invalidated.push(name);
        return at([...path, String(key)]);
      },
    });
  const utils = at([]);

  return {
    trpc: utils,
    queries,
    mutations,
    invalidated,
    /** Makes a procedure answer, and returns what it was called with. */
    onMutation: (path: string, result: unknown = {}) => {
      const run = vi.fn<(input: unknown) => unknown>(() => result);
      mutations[path] = run;
      return run;
    },
    reset: () => {
      for (const key of Object.keys(queries)) delete queries[key];
      for (const key of Object.keys(mutations)) delete mutations[key];
      invalidated.length = 0;
    },
  };
};

export const trpcMock = createTrpcMock();
export const trpc = trpcMock.trpc;
