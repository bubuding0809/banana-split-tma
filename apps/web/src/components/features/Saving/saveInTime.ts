import { TRPCClientError } from "@trpc/client";

/** Far longer than a save takes, and as long as anyone wants to wait. */
export const SAVE_TIMEOUT_MS = 10_000;
const NO_CONNECTION = "No connection. Check your internet and try again.";

// By default a save without a connection waits for one, and says nothing.
export const saveOptions = { networkMode: "always" } as const;

/** A lost connection can leave a request without an answer for minutes. */
export const inTime = async <T>(save: Promise<T>) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(NO_CONNECTION)), SAVE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([save, timeout]);
  } catch (error) {
    // Only an answer from the server has data.
    if (error instanceof TRPCClientError && !error.data)
      throw new Error(NO_CONNECTION, { cause: error });
    throw error;
  } finally {
    clearTimeout(timer);
  }
};

/** With an ID of our own: the first try did arrive, only its answer got lost. */
export const isAlreadySaved = (error: unknown) =>
  error instanceof TRPCClientError && error.data?.code === "CONFLICT";
