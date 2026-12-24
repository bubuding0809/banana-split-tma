import {
  callTRPCProcedure,
  getTRPCErrorFromUnknown,
  getTRPCErrorShape,
} from "@trpc/server";
import type { User as TelegramUser } from "@telegram-apps/init-data-node";
import superjson from "superjson";
import { appRouter } from "../root.js";
import { createConnectedAppContext } from "../trpc.js";

interface Call {
  user: TelegramUser;
  env: Readonly<Record<string, string | undefined>>;
  path: string;
  type: "query" | "mutation" | "subscription";
  input: unknown;
  signal?: AbortSignal;
}

/**
 * Runs an API procedure inside this server for a user who logged in through a
 * connected app. The reply has the same form as one that came over HTTP.
 */
export async function callForConnectedApp(call: Call) {
  const ctx = createConnectedAppContext(call.user, call.env);
  const { path, type, input } = call;
  try {
    const data: unknown = await callTRPCProcedure({
      router: appRouter,
      path,
      type,
      ctx,
      getRawInput: async () => input,
      input,
      signal: call.signal,
      batchIndex: 0,
    });
    return {
      ok: true as const,
      data: superjson.deserialize<unknown>(superjson.serialize(data)),
    };
  } catch (cause) {
    const error = getTRPCErrorFromUnknown(cause);
    const shape = getTRPCErrorShape({
      config: appRouter._def._config,
      error,
      type,
      path,
      input,
      ctx,
    });
    return { ok: false as const, error: shape };
  }
}
