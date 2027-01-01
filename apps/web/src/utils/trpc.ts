import { MutationCache, QueryClient } from "@tanstack/react-query";
import { httpBatchLink, splitLink } from "@trpc/client";
import { createTRPCReact } from "@trpc/react-query";
import { TRPCClientError } from "@trpc/client";
import superjson from "superjson";
import { getQueryKey } from "@trpc/react-query";
import type { AppRouter } from "@dko/trpc";
import { initDataRaw, retrieveLaunchParams } from "@telegram-apps/sdk-react";

export const queryClient: QueryClient = new QueryClient({
  // Almost any change can move an amount in the pictures at the top.
  mutationCache: new MutationCache({
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: getQueryKey(trpc.expenseShare.getMyGroups),
      }),
  }),
  defaultOptions: {
    queries: {
      retry: (failureCount, error) => {
        // Neither a missing thing nor a refusal changes by asking again
        if (
          error instanceof TRPCClientError &&
          (error.data?.code === "NOT_FOUND" || error.data?.code === "FORBIDDEN")
        ) {
          return false;
        }
        // Default retry logic: retry up to 3 times for other errors
        return failureCount < 3;
      },
    },
  },
});

// Which Telegram app this is, for usage counts. Left out when there is none.
function platformHeader(): Record<string, string> {
  try {
    const { platform } = retrieveLaunchParams();
    // fetch throws on some characters, so only send a plain word
    return /^\w+$/.test(platform) ? { "x-telegram-platform": platform } : {};
  } catch {
    return {};
  }
}

export const trpc = createTRPCReact<AppRouter>({});

const batchLink = () =>
  httpBatchLink({
    url: import.meta.env.VITE_TRPC_URL ?? "/trpc",
    transformer: superjson,
    async headers() {
      return {
        Authorization: `tma ${initDataRaw()}`,
        ...platformHeader(),
      };
    },
  });

export const trpcClient = trpc.createClient({
  links: [
    splitLink({
      // A batch is as slow as its slowest part, and these wait for Telegram.
      // Each link has batches of its own, so there have to be two.
      condition: ({ path }) => path.startsWith("telegram."),
      true: batchLink(),
      false: batchLink(),
    }),
  ],
});
