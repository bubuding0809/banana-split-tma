import { randomUUID } from "node:crypto";
import { type Middleware } from "grammy";
import { createLogger, type Logger } from "@repo/logger";
import { type BotContext } from "../types.js";

// Telegram commands are 1-32 letters, digits or underscores, optionally
// followed by the bot's name. Everything after that is what the person wrote.
const COMMAND_RE = /^\/\w{1,32}(?:@\w+)?(?=\s|$)/;

export function makeLoggerMiddleware(log: Logger): Middleware<BotContext> {
  return async (ctx, next) => {
    const requestId = randomUUID();
    const updateId = ctx.update.update_id;
    const chatId = ctx.chat?.id?.toString();
    const userId = ctx.from?.id?.toString();
    const username = ctx.from?.username;

    const child = log.child({
      request_id: requestId,
      update_id: updateId,
      chat_id: chatId,
      user_id: userId,
      username,
    });

    ctx.log = child;
    ctx.requestId = requestId;

    // update_type stays low-cardinality (a Telegram event class) so Axiom
    // dashboards can group cleanly. action is the command name or the button
    // id. Never log what someone wrote: messages, captions, inline queries.
    let updateType = "other";
    let action: string | undefined;
    if (ctx.message?.text !== undefined) {
      updateType = "message";
      action = COMMAND_RE.exec(ctx.message.text)?.[0];
    } else if (ctx.callbackQuery?.data !== undefined) {
      updateType = "callback_query";
      action = ctx.callbackQuery.data;
    } else if (ctx.inlineQuery?.query !== undefined) {
      updateType = "inline_query";
    } else if (ctx.myChatMember) {
      updateType = "my_chat_member";
    } else if (ctx.message) {
      // Non-text message (photo, sticker, etc.)
      updateType = "message";
    }

    child.info({ update_type: updateType, action }, "bot.update.start");

    const start = Date.now();
    try {
      await next();
      child.info({ duration_ms: Date.now() - start }, "bot.update.end");
    } catch (err) {
      child.error(
        { err, duration_ms: Date.now() - start },
        "bot.update.unhandled"
      );
      throw err;
    }
  };
}

export const loggerMiddleware = makeLoggerMiddleware(createLogger("bot"));
