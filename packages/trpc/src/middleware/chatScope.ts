import { Db } from "../trpc.js";
import { TRPCError } from "@trpc/server";

export interface SessionWithScope {
  authType:
    | "superadmin"
    | "chat-api-key"
    | "user-api-key"
    | "telegram"
    | "agent";
  chatId: bigint | null;
  user?: { id: bigint | number; [key: string]: any } | null;
}

/**
 * Asserts that a session is authorized to access the given chatId.
 * - Superadmin: always allowed (no restriction).
 * - Chat-api-key auth: input chatId must match session chatId exactly.
 * - User-api-key / Telegram auth: MUST verify membership via db.
 *
 * Call this at the START of any procedure handler that accepts chatId as input.
 */
export async function assertChatAccess(
  session: SessionWithScope,
  db: Db,
  inputChatId: bigint | number
): Promise<void> {
  if (session.authType === "superadmin") return;

  const inputAsBigInt =
    typeof inputChatId === "number" ? BigInt(inputChatId) : inputChatId;

  if (session.authType === "chat-api-key") {
    if (session.chatId !== inputAsBigInt) {
      throw new TRPCError({
        code: "FORBIDDEN",
        message: "This API key does not have access to the requested chat",
      });
    }
    return;
  }

  // telegram or user-api-key auth MUST verify membership
  if (!("user" in session) || !session.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User not authenticated",
    });
  }

  const isMember = await db.chat.findFirst({
    where: {
      id: inputAsBigInt,
      members: { some: { id: BigInt((session.user as any).id) } },
    },
  });

  if (!isMember) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You are not a member of this chat",
    });
  }
}

/**
 * Asserts that the current request is NOT from a chat-scoped API key.
 * Use this for procedures that should be blocked entirely for chat-scoped keys
 * (e.g., getAllChats, telegram.* procedures).
 */
export function assertNotChatScoped(session: SessionWithScope): void {
  if (session.authType === "chat-api-key") {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "This operation is not available with a chat-scoped API key",
    });
  }
}

/** Asserts that the caller is this user. Our own servers may act for anyone. */
export function assertSelf(session: SessionWithScope, userId: bigint): void {
  if (session.authType === "superadmin") return;
  if (!session.user || BigInt(session.user.id) !== userId) {
    throw new TRPCError({
      code: "FORBIDDEN",
      message: "You can only change your own profile",
    });
  }
}

/**
 * Whether the caller may see this user's profile, phone number included: their
 * own, or that of somebody they share a group with. A chat key sees the members
 * of its chat. Nobody with an open balance can be removed from a group, so
 * people who still owe each other always share one.
 */
export async function canSeeUser(
  session: SessionWithScope,
  db: Db,
  userId: bigint
): Promise<boolean> {
  if (session.authType === "superadmin") return true;

  const isTarget = { members: { some: { id: userId } } };
  if (session.authType === "chat-api-key") {
    if (session.chatId === null) return false;
    return !!(await db.chat.findFirst({
      where: { id: session.chatId, ...isTarget },
      select: { id: true },
    }));
  }

  if (!session.user) return false;
  const callerId = BigInt(session.user.id);
  if (callerId === userId) return true;
  return !!(await db.chat.findFirst({
    where: { AND: [{ members: { some: { id: callerId } } }, isTarget] },
    select: { id: true },
  }));
}
