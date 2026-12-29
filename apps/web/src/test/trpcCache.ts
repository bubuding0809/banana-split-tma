import { type QueryClient, useMutation, useQuery } from "@tanstack/react-query";

type Call = (input?: unknown) => Promise<unknown>;

/**
 * A stand-in for `trpc` with a real cache, for tests where the order in which
 * answers arrive matters. Procedures are found by path, like "chat.getChat".
 * There is one entry per query, whatever its input is.
 */
export const trpcCache = {
  client: undefined as QueryClient | undefined,
  calls: {} as Record<string, Call>,
};

const at = (path: string[]): unknown =>
  new Proxy(() => {}, {
    get: (_, key) => {
      const name = path.join(".");
      const queryKey = [name];
      const run: Call = async (input) => {
        const call = trpcCache.calls[name];
        if (!call) throw new Error(`No answer for ${name}`);
        return call(input);
      };
      const client = trpcCache.client!;
      switch (key) {
        case "useUtils":
          return () => at([]);
        case "useQuery":
          return (input: unknown, options?: object) =>
            useQuery({ ...options, queryKey, queryFn: () => run(input) });
        case "useMutation":
          return (options?: object) =>
            useMutation({ ...options, mutationFn: run });
        case "getData":
          return () => client.getQueryData(queryKey);
        case "setData":
          return (_input: unknown, data: unknown) =>
            client.setQueryData(queryKey, data);
        case "cancel":
          return () => client.cancelQueries({ queryKey });
        case "invalidate":
          return () => client.invalidateQueries({ queryKey });
        default:
          return at([...path, String(key)]);
      }
    },
  });

export const trpc = at([]);
