import { TRPCClientError } from "@trpc/client";
import type { TrpcClient } from "./client.js";
import { readableError } from "./tools/utils.js";

interface Scope {
  scoped: boolean;
  chatId: number | null;
  chatTitle: string | null;
}

/**
 * Per-request scope cache. Uses WeakMap keyed on TrpcClient so that scope
 * is fetched at most once per request (each request creates a fresh client).
 */
const scopeCache = new WeakMap<TrpcClient, Promise<Scope>>();

/**
 * Fetches the API key scope from the backend.
 * Chat-scoped keys return { scoped: true, chatId, chatTitle }.
 * Superadmin keys return { scoped: false, chatId: null, chatTitle: null }.
 *
 * Results are cached per TrpcClient instance (i.e. per request).
 */
export function getScope(trpc: TrpcClient): Promise<Scope> {
  let cached = scopeCache.get(trpc);
  if (!cached) {
    cached = fetchScope(trpc);
    scopeCache.set(trpc, cached);
  }
  return cached;
}

async function fetchScope(trpc: TrpcClient): Promise<Scope> {
  try {
    const result = await trpc.apiKey.getScope.query();

    if (result.scoped) {
      return {
        scoped: true,
        chatId: result.chatId,
        chatTitle: result.chatTitle,
      };
    } else {
      return {
        scoped: false,
        chatId: null,
        chatTitle: null,
      };
    }
  } catch (error) {
    throw new Error(`Failed to verify API key scope: ${readableError(error)}`);
  }
}

/**
 * Resolves the chat_id for a tool call.
 * If scoped, returns the scoped chatId (ignoring any user-provided value).
 * If unscoped, returns the user-provided chatId or throws.
 */
export async function resolveChatId(
  trpc: TrpcClient,
  userProvidedChatId?: number
): Promise<number> {
  const scope = await getScope(trpc);

  if (scope.scoped && scope.chatId !== null) {
    return scope.chatId;
  }

  if (userProvidedChatId === undefined) {
    throw new Error(
      "chat_id is required. This API key is not scoped to a specific chat."
    );
  }

  return userProvidedChatId;
}

export interface Caller {
  id: number;
  firstName: string;
  lastName: string | null;
}

const callerCache = new WeakMap<TrpcClient, Promise<Caller | null>>();

/**
 * The person behind a user-level key. Null for keys that belong to a chat or
 * to the superadmin, which act for nobody in particular.
 */
export function getCaller(trpc: TrpcClient): Promise<Caller | null> {
  let cached = callerCache.get(trpc);
  if (!cached) {
    cached = fetchCaller(trpc);
    callerCache.set(trpc, cached);
  }
  return cached;
}

async function fetchCaller(trpc: TrpcClient): Promise<Caller | null> {
  if ((await getScope(trpc)).scoped) return null;
  try {
    return await trpc.user.getMe.query();
  } catch (error) {
    // The scope check above already accepted the key, so this only means that
    // the key has no user.
    if (
      error instanceof TRPCClientError &&
      error.data?.code === "UNAUTHORIZED"
    ) {
      return null;
    }
    throw error;
  }
}

/**
 * Who to record as the author. The API trusts the ID it is given, so a user
 * key must not be able to name somebody else.
 */
export async function resolveCreatorId(
  trpc: TrpcClient,
  creatorId?: number
): Promise<number | undefined> {
  const caller = await getCaller(trpc);
  if (!caller) return creatorId;
  if (creatorId !== undefined && creatorId !== caller.id) {
    throw new Error(
      `creator_id must be your own user ID (${caller.id}). You can leave it out.`
    );
  }
  return caller.id;
}

/**
 * The app only lets people settle, move or chase debts they are part of. The
 * API does not check this, so it is checked here for user keys.
 */
export async function assertCallerIsParty(
  trpc: TrpcClient,
  userIds: number[]
): Promise<void> {
  const caller = await getCaller(trpc);
  if (caller && !userIds.includes(caller.id)) {
    throw new Error(
      `You can only do this for debts you are part of. Your user ID is ${caller.id}.`
    );
  }
}

/**
 * Loads a chat the caller belongs to. `chat.getChat` and the reminder
 * procedures do not check membership themselves, so it is checked here.
 */
export async function getAccessibleChat(trpc: TrpcClient, chatId: number) {
  const scope = await getScope(trpc);
  if (scope.scoped) {
    if (scope.chatId !== chatId) {
      throw new Error("This API key does not have access to that group.");
    }
  } else {
    const chats = await trpc.chat.getAllChats.query({});
    if (!chats.some((chat) => chat.id === chatId)) {
      throw new Error(
        `No group with ID ${chatId} among yours. Use banana_list_chats to see them.`
      );
    }
  }
  return trpc.chat.getChat.query({ chatId });
}
