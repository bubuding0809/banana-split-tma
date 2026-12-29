import { TRPCError } from "@trpc/server";
import { z } from "zod";
import type { Logger } from "@repo/logger";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import { sendWelcome } from "../../services/welcome.js";
import { type Db, protectedProcedure } from "../../trpc.js";
import { isRefused, setBotCanMessage } from "../../utils/botMessages.js";
import { claimWelcome, findOrCreateUser, type NewPerson } from "./start.js";

export interface Deps {
  welcome: () => Promise<void>;
  /** Fails when the bot can't message them. They see nothing of it. */
  reach: () => Promise<unknown>;
}

/**
 * Somebody at the door of the app says that the bot may message them. That is
 * only true once Telegram lets it, so new people are sent the welcome, and
 * people who had one before are checked without a message.
 */
export const enterHandler = async (
  person: NewPerson,
  db: Db,
  log: Logger,
  { welcome, reach }: Deps
): Promise<{ canMessage: boolean }> => {
  const { userId } = person;
  const user = await findOrCreateUser(person, db, log);
  const isFirst = await claimWelcome(db, userId);
  if (!isFirst && user.botCanMessage) return { canMessage: true };

  try {
    await (isFirst ? welcome() : reach());
  } catch (error) {
    // Nothing arrived, so they still get it another time.
    if (isFirst)
      await db.user.updateMany({
        where: { id: BigInt(userId) },
        data: { welcomedAt: null },
      });
    if (!isRefused(error)) throw error;
    await setBotCanMessage(db, [userId], false);
    return { canMessage: false };
  }
  await setBotCanMessage(db, [userId], true);
  return { canMessage: true };
};

export default protectedProcedure
  .output(z.object({ canMessage: z.boolean() }))
  .mutation(async ({ ctx }) => {
    assertNotChatScoped(ctx.session);
    const { user } = ctx.session;
    if (!user)
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "User not authenticated",
      });
    const id = Number(user.id);
    return enterHandler(
      {
        userId: id,
        firstName: user.first_name,
        lastName: user.last_name ?? null,
        userName: user.username ?? null,
      },
      ctx.db,
      ctx.log,
      {
        welcome: async () =>
          sendWelcome(
            {
              api: ctx.teleBot,
              log: ctx.log,
              botUsername: (await ctx.teleBot.getMe()).username,
            },
            { id, firstName: user.first_name },
            "first"
          ),
        reach: () => ctx.teleBot.sendChatAction(id, "typing"),
      }
    );
  });
