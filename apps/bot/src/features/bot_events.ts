import { Composer, InlineKeyboard } from "grammy";
import { BotContext } from "../types.js";
import {
  GROUP_JOIN_MESSAGE,
  GROUP_INSTRUCTION,
  MIGRATION_MESSAGE_GROUP,
} from "./messages.js";
import { ChatUtils } from "../utils/chat.js";
import { env } from "../env.js";

export const botEventsFeature = new Composer<BotContext>();

botEventsFeature.on("my_chat_member", async (ctx, next) => {
  const chat = ctx.myChatMember.chat;

  // Telegram tells this when someone blocks the bot, or unblocks it.
  if (chat.type === "private") {
    const can = ctx.myChatMember.new_chat_member.status === "member";
    try {
      await ctx.trpc.user.setBotCanMessage({ userId: chat.id, can });
      ctx.log.info({ can }, "bot_events.user.block.end");
    } catch (err) {
      ctx.log.warn({ err }, "bot_events.user.block.failed");
    }
    return next();
  }

  if (chat.type !== "group" && chat.type !== "supergroup") {
    return next();
  }

  const oldStatus = ctx.myChatMember.old_chat_member.status;
  const newStatus = ctx.myChatMember.new_chat_member.status;

  const wasNotMember = oldStatus === "left" || oldStatus === "kicked";
  const isNowMember =
    newStatus === "member" ||
    newStatus === "administrator" ||
    newStatus === "restricted";

  if (!wasNotMember || !isNowMember) {
    return next();
  }

  const runStart = Date.now();
  ctx.log.info({ chat_type: chat.type }, "bot_events.chat.add.start");

  try {
    let chatPhotoUrl: string | undefined;
    const fullChat = await ctx.api.getChat(chat.id);
    if (fullChat.photo) {
      const file = await ctx.api.getFile(fullChat.photo.big_file_id);
      chatPhotoUrl = file.file_path;
    }

    let existingChat: Awaited<ReturnType<typeof ctx.trpc.chat.getChat>> | null =
      null;
    try {
      existingChat = await ctx.trpc.chat.getChat({ chatId: chat.id });
    } catch (e: unknown) {
      if ((e as any)?.code !== "NOT_FOUND") {
        throw e;
      }
    }

    if (existingChat) {
      // Either: this chat was created by a prior add (re-add path)
      // or: it was just created by migrateChat (migratedFromChatId is set).
      // In both cases skip the welcome — the user has been greeted before,
      // or the migrate handler will deliver its own dedicated message.
      // The group may have been renamed while the bot was away, so heal
      // the stored title.
      if (chat.title && chat.title !== existingChat.title) {
        await ctx.trpc.chat.updateChat({ chatId: chat.id, title: chat.title });
      }
      ctx.log.info(
        {
          duration_ms: Date.now() - runStart,
          outcome: "skip_existing",
          migrated: existingChat.migratedFromChatId !== null,
        },
        "bot_events.chat.add.end"
      );
      return next();
    }

    await ctx.trpc.chat.createChat({
      chatId: chat.id,
      chatTitle: chat.title || `Group:${chat.id}`,
      chatType: chat.type,
      chatPhoto: chatPhotoUrl || undefined,
    });

    await ctx.reply(GROUP_JOIN_MESSAGE);

    await ctx.reply(GROUP_INSTRUCTION, {
      parse_mode: "MarkdownV2",
    });

    // After the welcome, because listing a group takes a few seconds. Without
    // it people still join by opening the app.
    let added = 0;
    try {
      ({ added } = await ctx.trpc.chat.addAllTelegramMembers({
        chatId: chat.id,
      }));
    } catch (err) {
      ctx.log.warn({ err }, "bot_events.chat.members.failed");
    }

    ctx.log.info(
      { duration_ms: Date.now() - runStart, outcome: "ok", added },
      "bot_events.chat.add.end"
    );
  } catch (err) {
    ctx.log.error(
      { err, duration_ms: Date.now() - runStart },
      "bot_events.chat.add.failed"
    );
    await ctx.reply("❌ Failed to initialize chat");
  }
});

// Telegram sends a service message when a group is renamed; keep the stored
// title in sync. Silent in the group — a failure here only means the title
// stays stale, so log and move on.
botEventsFeature.on("message:new_chat_title", async (ctx) => {
  const runStart = Date.now();
  ctx.log.info({}, "bot_events.chat.rename.start");

  try {
    await ctx.trpc.chat.updateChat({
      chatId: ctx.chat.id,
      title: ctx.message.new_chat_title,
    });
    ctx.log.info(
      { duration_ms: Date.now() - runStart, outcome: "ok" },
      "bot_events.chat.rename.end"
    );
  } catch (err) {
    ctx.log.warn(
      { err, duration_ms: Date.now() - runStart },
      "bot_events.chat.rename.failed"
    );
  }
});

// People who join, leave or are kicked later. Telegram sends these to bots that
// are not admins too. Silent in the group.
botEventsFeature.on(
  ["message:new_chat_members", "message:left_chat_member"],
  async (ctx) => {
    const users = ctx.message.new_chat_members ?? [];
    const left = ctx.message.left_chat_member;
    for (const user of left ? [...users, left] : users) {
      if (user.is_bot) continue;
      try {
        const outcome = await ctx.trpc.chat.syncTelegramMember({
          chatId: ctx.chat.id,
          person: {
            id: user.id,
            firstName: user.first_name,
            lastName: user.last_name ?? null,
            username: user.username ?? null,
          },
        });
        ctx.log.info({ outcome }, "bot_events.chat.member.end");
      } catch (err) {
        ctx.log.warn({ err }, "bot_events.chat.member.failed");
      }
    }
  }
);

async function runMigration(
  ctx: BotContext,
  oldChatId: number,
  newChatId: number,
  direction: "to" | "from"
): Promise<void> {
  const runStart = Date.now();
  ctx.log.info(
    { old_chat_id: oldChatId, new_chat_id: newChatId, direction },
    "bot_events.chat.migrate.start"
  );

  try {
    const result = await ctx.trpc.chat.migrateChat({ oldChatId, newChatId });

    if (!result.migrated) {
      // Idempotent no-op: the other side's event already migrated. Stay quiet.
      ctx.log.info(
        { duration_ms: Date.now() - runStart, outcome: "skipped" },
        "bot_events.chat.migrate.end"
      );
      return;
    }

    const chatContext = ChatUtils.createChatContext(newChatId, "supergroup");
    const url = ChatUtils.createMiniAppUrl(
      env.MINI_APP_DEEPLINK || "",
      ctx.me.username,
      chatContext,
      "compact"
    );

    const keyboard = new InlineKeyboard().url("🍌 Banana Splitz", url);

    await ctx.api.sendMessage(newChatId, MIGRATION_MESSAGE_GROUP, {
      reply_markup: keyboard,
      parse_mode: "MarkdownV2",
    });

    ctx.log.info(
      { duration_ms: Date.now() - runStart, outcome: "ok" },
      "bot_events.chat.migrate.end"
    );
  } catch (err) {
    ctx.log.error(
      { err, duration_ms: Date.now() - runStart },
      "bot_events.chat.migrate.failed"
    );
    throw err;
  }
}

botEventsFeature.on("message:migrate_to_chat_id", async (ctx) => {
  const oldChatId = ctx.chat.id;
  const newChatId = ctx.message.migrate_to_chat_id;
  await runMigration(ctx, oldChatId, newChatId, "to");
});

botEventsFeature.on("message:migrate_from_chat_id", async (ctx) => {
  const newChatId = ctx.chat.id;
  const oldChatId = ctx.message.migrate_from_chat_id;
  await runMigration(ctx, oldChatId, newChatId, "from");
});
