import { GrammyError, type Api } from "grammy";
import { TRPCError } from "@trpc/server";
import type { Db } from "../trpc.js";
import { assertChatAccess, type SessionWithScope } from "./chatScope.js";

type MembershipApi = Pick<Api, "getChatMember">;

// The cause reaches the error log, so a refusal over admin rights is visible.
const notInGroup = (cause?: unknown) =>
  new TRPCError({
    code: "FORBIDDEN",
    message:
      "You are not in this Telegram group. Ask a member to add you to the group.",
    cause,
  });

/**
 * Asserts that Telegram itself says the user is in the group right now. Used
 * only when somebody joins on their own; stored members are never re-checked,
 * because members can add friends who are not in the Telegram group.
 *
 * Fails closed. An outage is a separate, retryable error from a refusal.
 */
export async function assertInTelegramGroup(
  teleBot: MembershipApi,
  chatId: bigint | number,
  userId: bigint | number
): Promise<void> {
  // Private chats have positive ids and belong to one person.
  if (Number(chatId) >= 0) throw notInGroup();

  let member: Awaited<ReturnType<MembershipApi["getChatMember"]>>;
  try {
    member = await teleBot.getChatMember(Number(chatId), Number(userId));
  } catch (error) {
    // 400/403: Telegram answered, and the bot or the user is not in the group.
    if (
      error instanceof GrammyError &&
      (error.error_code === 400 || error.error_code === 403)
    ) {
      throw notInGroup(error);
    }
    throw new TRPCError({
      code: "SERVICE_UNAVAILABLE",
      message: "Could not check your group with Telegram. Please try again.",
      cause: error,
    });
  }

  const isIn =
    member.status === "creator" ||
    member.status === "administrator" ||
    member.status === "member" ||
    (member.status === "restricted" && member.is_member);
  if (!isIn) throw notInGroup();
}

/**
 * assertChatAccess for the first request of the mini app. A person who is in
 * the Telegram group but not stored yet is added here, in the same step as the
 * check. Without this, a new person could not load the group they are joining.
 */
export async function ensureChatAccess(
  session: SessionWithScope,
  db: Db,
  teleBot: MembershipApi,
  chatId: number
): Promise<void> {
  // Only the mini app joins by opening a group. Keys and the agent do not.
  if (session.authType !== "telegram" || !session.user) {
    return assertChatAccess(session, db, chatId);
  }

  const userId = BigInt(session.user.id);
  const [chat, user] = await Promise.all([
    db.chat.findUnique({
      where: { id: chatId },
      select: { members: { where: { id: userId }, select: { id: true } } },
    }),
    db.user.findUnique({ where: { id: userId }, select: { id: true } }),
  ]);
  if (!chat) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Chat not found" });
  }
  if (chat.members.length > 0) return;
  // The app prefetches the group before it sends a new person to the bot.
  if (!user) {
    throw new TRPCError({ code: "NOT_FOUND", message: "User not registered" });
  }

  await assertInTelegramGroup(teleBot, chatId, userId);
  // Connecting twice is harmless, so parallel first requests are fine.
  await db.chat.update({
    where: { id: chatId },
    data: { members: { connect: { id: userId } } },
  });
}
