import { GrammyError, type Api } from "grammy";
import type { InlineKeyboardMarkup } from "grammy/types";
import type { Logger } from "@repo/logger";
import type { Db } from "../trpc.js";

/**
 * In Telegram a bot can only message people who started it and did not block it
 * since. `User.botCanMessage` keeps track of that. It is null when not known,
 * and then it is worth a try.
 */

/** Telegram says that the bot can't message this person, whatever it sends. */
export const isRefused = (error: unknown): boolean =>
  error instanceof GrammyError &&
  ((error.error_code === 403 &&
    /blocked by the user|initiate conversation|user is deactivated/i.test(
      error.description
    )) ||
    (error.error_code === 400 && /chat not found/i.test(error.description)));

/** Only writes when it changes, and nothing for people who are not saved. */
export const setBotCanMessage = async (
  db: Pick<Db, "user">,
  userIds: (number | bigint)[],
  can: boolean
): Promise<void> => {
  if (userIds.length === 0) return;
  await db.user.updateMany({
    where: {
      id: { in: userIds.map(BigInt) },
      OR: [{ botCanMessage: null }, { botCanMessage: !can }],
    },
    data: { botCanMessage: can },
  });
};

/** Like `setBotCanMessage`, but never fails: the message counts, not this. */
export const noteBotCanMessage = async (
  db: Pick<Db, "user">,
  userIds: (number | bigint)[],
  can: boolean,
  log: Pick<Logger, "warn">
): Promise<void> => {
  try {
    await setBotCanMessage(db, userIds, can);
  } catch (err) {
    log.warn({ err }, "user.botCanMessage.update.failed");
  }
};

/** Sends someone a private message, and remembers whether that is possible. */
export const createSendDm =
  (ctx: { db: Db; teleBot: Pick<Api, "sendMessage">; log: Logger }) =>
  async (
    userId: number,
    caption: string,
    replyMarkup?: InlineKeyboardMarkup
  ): Promise<void> => {
    try {
      await ctx.teleBot.sendMessage(userId, caption, {
        parse_mode: "MarkdownV2",
        link_preview_options: { is_disabled: true },
        ...(replyMarkup ? { reply_markup: replyMarkup } : {}),
      });
    } catch (error) {
      if (isRefused(error))
        await noteBotCanMessage(ctx.db, [userId], false, ctx.log);
      throw error;
    }
    await noteBotCanMessage(ctx.db, [userId], true, ctx.log);
  };
