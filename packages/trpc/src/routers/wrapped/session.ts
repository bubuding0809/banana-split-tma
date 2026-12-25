import { TRPCError } from "@trpc/server";
import type { SessionWithScope } from "../../middleware/chatScope.js";

/**
 * The person Telegram says is looking. Keys and agents that act for somebody
 * are refused: this is for the person's own eyes.
 */
export function viewerId(session: SessionWithScope): number {
  if (session.authType !== "telegram" || !session.user)
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "Open this from Telegram",
    });
  return Number(session.user.id);
}
