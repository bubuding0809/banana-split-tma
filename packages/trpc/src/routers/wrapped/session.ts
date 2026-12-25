import { TRPCError } from "@trpc/server";
import type { SessionWithScope } from "../../middleware/chatScope.js";

/**
 * The person Telegram says is looking. Keys and agents that act for somebody
 * are refused: this is for the person's own eyes. A "superadmin" session only
 * has a user when Telegram's signed data came with the key.
 */
export function viewerId(session: SessionWithScope): number {
  const isSigned =
    session.authType === "telegram" || session.authType === "superadmin";
  if (!isSigned || !session.user)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Open this from Telegram",
    });
  return Number(session.user.id);
}
