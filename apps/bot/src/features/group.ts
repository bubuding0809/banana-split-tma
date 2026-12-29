import { Composer, InlineKeyboard, InputFile } from "grammy";
import { welcomePicture } from "@dko/trpc";
import { BotContext } from "../types.js";
import { BotMessages } from "./messages.js";
import { env } from "../env.js";
import { ChatUtils } from "../utils/chat.js";
import { escapeMarkdownV2 } from "../utils/markdown.js";

export const groupFeature = new Composer<BotContext>();

/** Each one is a call to Telegram, and people are waiting for the pin. */
const MAX_OLD_PINS = 5;

export function groupAppButton(ctx: BotContext): InlineKeyboard {
  const chat = ctx.chat!;
  const url = ChatUtils.createMiniAppUrl(
    env.MINI_APP_DEEPLINK,
    ctx.me.username,
    ChatUtils.createChatContext(chat.id, chat.type),
    "compact"
  );
  return new InlineKeyboard().url(
    chat.title ? `🍌 Open ${chat.title}` : "🍌 Banana Splitz",
    url
  );
}

/**
 * Takes down the bot's own app buttons from the top of the pins. Those from
 * before we kept their ids are only found this way. Other pins stay.
 */
async function unpinOld(ctx: BotContext, url: string): Promise<void> {
  for (let i = 0; i < MAX_OLD_PINS; i++) {
    const { pinned_message: top } = await ctx.api.getChat(ctx.chat!.id);
    if (!top || top.from?.id !== ctx.me.id || !("reply_markup" in top)) return;
    const button = top.reply_markup?.inline_keyboard[0]?.[0];
    if (!button || !("url" in button) || button.url !== url) return;
    await ctx.api.unpinChatMessage(ctx.chat!.id, top.message_id);
  }
}

/** Pins a message with the app button, in place of the last one. */
async function pinApp(
  ctx: BotContext,
  message_id: number,
  keyboard: InlineKeyboard
): Promise<boolean> {
  const chat = ctx.chat!;
  const button = keyboard.inline_keyboard[0]![0]!;

  try {
    if ("url" in button) await unpinOld(ctx, button.url);
  } catch (err) {
    ctx.log.warn({ err }, "group.pin.unpin_old.failed");
  }

  try {
    await ctx.api.pinChatMessage(chat.id, message_id, {
      disable_notification: true,
    });
  } catch (err) {
    ctx.log.warn({ err, outcome: "fallback" }, "group.pin.failed");
    return false;
  }

  // Somebody may have pinned something since, so the last one is not on top.
  try {
    const old = await ctx.trpc.chat.swapPinnedMessage({
      chatId: chat.id,
      messageId: message_id,
    });
    if (old) await ctx.api.unpinChatMessage(chat.id, old);
  } catch (err) {
    ctx.log.warn({ err }, "group.pin.swap.failed");
  }
  return true;
}

/** The bot's hello in a new group. Returns whether it could pin it. */
export async function sendGroupHello(ctx: BotContext): Promise<boolean> {
  const title = ctx.chat?.title ?? "everyone";
  const text = BotMessages.GROUP_HELLO.replace("{title}", () =>
    escapeMarkdownV2(title)
  );
  const reply_markup = groupAppButton(ctx);
  const options = { reply_markup, parse_mode: "MarkdownV2" as const };

  const { message_id } = await ctx
    .replyWithPhoto(new InputFile(welcomePicture, "hey.jpg"), {
      caption: text,
      ...options,
    })
    .catch((err: unknown) => {
      // Some groups allow no pictures, and the button matters more.
      ctx.log.warn({ err }, "group.hello.picture.failed");
      return ctx.reply(text, options);
    });

  // Quiet when it may not pin: nobody asked for a pin yet.
  return pinApp(ctx, message_id, reply_markup);
}

/** /start and /pin: one message with the app button, always the latest. */
async function sendPinned(ctx: BotContext): Promise<boolean> {
  const chat = ctx.chat!;
  const thread = { message_thread_id: ctx.message?.message_thread_id };
  const keyboard = groupAppButton(ctx);

  const { message_id } = await ctx.reply(
    chat.title
      ? BotMessages.PIN_MESSAGE_GROUP.replace("{title}", () =>
          escapeMarkdownV2(chat.title)
        )
      : BotMessages.PIN_MESSAGE,
    { reply_markup: keyboard, parse_mode: "MarkdownV2", ...thread }
  );

  const pinned = await pinApp(ctx, message_id, keyboard);
  if (!pinned)
    await ctx.reply(BotMessages.PIN_BY_HAND, {
      reply_parameters: { message_id },
      ...thread,
    });
  return pinned;
}

groupFeature.command("start", async (ctx, next) => {
  if (ctx.chat.type === "private") return next();
  const messageThreadId = ctx.message?.message_thread_id;

  const runStart = Date.now();
  ctx.log.info(
    { thread_id: messageThreadId, chat_type: ctx.chat.type },
    "group.start.start"
  );

  try {
    if (messageThreadId) {
      try {
        await ctx.trpc.chat.updateChat({
          chatId: ctx.chat.id,
          threadId: messageThreadId,
        });
      } catch (err) {
        ctx.log.warn(
          { err, outcome: "fallback" },
          "group.start.thread_save.failed"
        );
      }
    }

    const pinned = await sendPinned(ctx);

    ctx.log.info(
      { duration_ms: Date.now() - runStart, outcome: "ok", pinned },
      "group.start.end"
    );
  } catch (err) {
    ctx.log.error(
      { err, duration_ms: Date.now() - runStart },
      "group.start.failed"
    );
    throw err;
  }
});

groupFeature.command("pin", async (ctx) => {
  await sendPinned(ctx);
});

groupFeature.command("set_topic", async (ctx, next) => {
  if (ctx.chat.type === "private") return next();
  const messageThreadId = ctx.message?.message_thread_id;

  if (!messageThreadId || !ChatUtils.isForumChat(ctx.chat)) {
    return ctx.reply(BotMessages.ERROR_TOPIC_ONLY, {
      message_thread_id: messageThreadId,
    });
  }

  const topicStart = Date.now();
  ctx.log.info({ thread_id: messageThreadId }, "group.topic.start");
  try {
    await ctx.trpc.chat.updateChat({
      chatId: ctx.chat.id,
      threadId: messageThreadId,
    });
    await ctx.reply(BotMessages.SUCCESS_TOPIC_SET, {
      message_thread_id: messageThreadId,
    });
    ctx.log.info(
      { duration_ms: Date.now() - topicStart, outcome: "ok" },
      "group.topic.end"
    );
  } catch (err) {
    ctx.log.error(
      { err, duration_ms: Date.now() - topicStart },
      "group.topic.failed"
    );
    await ctx.reply(BotMessages.ERROR_TOPIC_SET_FAILED, {
      message_thread_id: messageThreadId,
    });
  }
});

groupFeature.command("summary", async (ctx) => {
  if (ctx.chat.type === "private") {
    return ctx.reply(BotMessages.ERROR_SUMMARY_GROUP_ONLY);
  }

  const messageThreadId = ctx.message?.message_thread_id;

  const progressMessage = await ctx.reply(BotMessages.SUMMARY_IN_PROGRESS, {
    message_thread_id: messageThreadId,
  });

  const summaryStart = Date.now();
  ctx.log.info({ thread_id: messageThreadId }, "group.summary.start");
  try {
    const result = await ctx.trpc.telegram.sendGroupReminderMessage({
      chatId: ctx.chat.id.toString(),
    });

    try {
      await ctx.api.deleteMessage(ctx.chat.id, progressMessage.message_id);
    } catch {
      // Ignore if deletion fails
    }

    if (result.messageId === null) {
      const reasonMessage = BotMessages.SUMMARY_NO_MESSAGE.replace(
        "{reason}",
        result.reason || "Unknown reason"
      );
      await ctx.reply(reasonMessage, {
        message_thread_id: messageThreadId,
      });
      ctx.log.info(
        {
          duration_ms: Date.now() - summaryStart,
          outcome: "skipped",
          reason: result.reason,
        },
        "group.summary.end"
      );
      return;
    }

    ctx.log.info(
      {
        duration_ms: Date.now() - summaryStart,
        outcome: "ok",
        message_id: result.messageId,
      },
      "group.summary.end"
    );
  } catch (err) {
    ctx.log.error(
      { err, duration_ms: Date.now() - summaryStart },
      "group.summary.failed"
    );
    try {
      await ctx.api.deleteMessage(ctx.chat.id, progressMessage.message_id);
    } catch {
      // Ignore if deletion fails
    }
    await ctx.reply(BotMessages.ERROR_SUMMARY_FAILED, {
      message_thread_id: messageThreadId,
    });
  }
});
