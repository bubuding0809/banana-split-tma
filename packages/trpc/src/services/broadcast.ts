import telegramifyMarkdown from "telegramify-markdown";
import { InputFile, type Api } from "grammy";
import { type Logger } from "@repo/logger";
import { type Db } from "../trpc.js";
import { isRefused, noteBotCanMessage } from "../utils/botMessages.js";
import { withRateLimit } from "./withRateLimit.js";
import {
  createBroadcastRows,
  finalizeBroadcast,
  markDeliveryFailed,
  markDeliverySent,
  resolveRecipients,
} from "./broadcastPersistence.js";

const RATE_LIMIT_DELAY_MS = 100;

export type BroadcastMedia = {
  /** An animation is a silent video that plays by itself, over and over. */
  kind: "photo" | "video" | "animation";
  buffer: Buffer;
  filename: string;
};

const MEDIA_KINDS = {
  photo: "PHOTO",
  video: "VIDEO",
  animation: "ANIMATION",
} as const;

export type BroadcastRecipient = {
  userId: number;
  username: string | null;
  firstName: string;
};

export type BroadcastSuccess = BroadcastRecipient;
export type BroadcastFailure = BroadcastRecipient & { error: string };

export type BroadcastResult = {
  broadcastId: string;
  successCount: number;
  failCount: number;
  successes: BroadcastSuccess[];
  failures: BroadcastFailure[];
};

/** A button under the message that opens a link. */
export type BroadcastButton = { text: string; url: string };

export const buttonMarkup = (button: BroadcastButton | null | undefined) =>
  button ? { reply_markup: { inline_keyboard: [[{ ...button }]] } } : undefined;

/** The button a saved broadcast was sent with. */
export const savedButton = (broadcast: {
  buttonText: string | null;
  buttonUrl: string | null;
}): BroadcastButton | undefined =>
  broadcast.buttonText && broadcast.buttonUrl
    ? { text: broadcast.buttonText, url: broadcast.buttonUrl }
    : undefined;

export type CreateBroadcastOptions = {
  message: string;
  targetUserIds?: number[];
  media?: BroadcastMedia;
  button?: BroadcastButton;
  createdByTelegramId: bigint | null;
  parentBroadcastId?: string;
};

export type BroadcastContext = {
  db: Db;
  teleBot: Api;
  log: Logger;
};

export async function createBroadcast(
  ctx: BroadcastContext,
  opts: CreateBroadcastOptions
): Promise<BroadcastResult> {
  const recipients = await resolveRecipients(ctx.db, opts.targetUserIds);
  const caption = opts.message.trim()
    ? telegramifyMarkdown(opts.message, "escape")
    : undefined;

  const { broadcastId, deliveryIdByUserId } = await createBroadcastRows(
    ctx.db,
    {
      createdByTelegramId: opts.createdByTelegramId,
      text: opts.message,
      mediaKind: opts.media ? MEDIA_KINDS[opts.media.kind] : null,
      mediaFileId: null,
      mediaFileName: opts.media?.filename ?? null,
      parentBroadcastId: opts.parentBroadcastId ?? null,
      button: opts.button ?? null,
      recipients,
    }
  );

  let cachedFileId: string | undefined;
  const successes: BroadcastSuccess[] = [];
  const failures: BroadcastFailure[] = [];
  const refused: number[] = [];

  const serial = withRateLimit(RATE_LIMIT_DELAY_MS);
  const sendOne = serial(async (r: (typeof recipients)[number]) => {
    const userId = Number(r.userId);
    const recipient: BroadcastRecipient = {
      userId,
      username: r.username,
      firstName: r.firstName,
    };
    const deliveryId = deliveryIdByUserId.get(r.userId);
    if (!deliveryId) return;

    try {
      let sentMessageId: number;

      if (opts.media) {
        const source =
          cachedFileId ?? new InputFile(opts.media.buffer, opts.media.filename);
        const extra = {
          ...(caption && { caption, parse_mode: "MarkdownV2" as const }),
          ...buttonMarkup(opts.button),
        };

        if (opts.media.kind === "photo") {
          const sent = await ctx.teleBot.sendPhoto(userId, source, extra);
          sentMessageId = sent.message_id;
          if (!cachedFileId) {
            const largest = sent.photo[sent.photo.length - 1];
            cachedFileId = largest?.file_id;
            if (cachedFileId) {
              await ctx.db.broadcast.update({
                where: { id: broadcastId },
                data: { mediaFileId: cachedFileId },
              });
            }
          }
        } else {
          const sent =
            opts.media.kind === "animation"
              ? await ctx.teleBot.sendAnimation(userId, source, extra)
              : await ctx.teleBot.sendVideo(userId, source, extra);
          sentMessageId = sent.message_id;
          if (!cachedFileId) {
            cachedFileId = ("animation" in sent ? sent.animation : sent.video)
              .file_id;
            if (cachedFileId) {
              await ctx.db.broadcast.update({
                where: { id: broadcastId },
                data: { mediaFileId: cachedFileId },
              });
            }
          }
        }
      } else if (caption) {
        const sent = await ctx.teleBot.sendMessage(userId, caption, {
          parse_mode: "MarkdownV2",
          ...buttonMarkup(opts.button),
        });
        sentMessageId = sent.message_id;
      } else {
        throw new Error("Broadcast must have a message or media attached.");
      }

      await markDeliverySent(ctx.db, deliveryId, BigInt(sentMessageId));
      successes.push(recipient);
    } catch (error) {
      if (isRefused(error)) refused.push(userId);
      const msg = error instanceof Error ? error.message : "Unknown error";
      ctx.log.error(
        { err: error, user_id: userId.toString() },
        "broadcast.delivery.failed"
      );
      await markDeliveryFailed(ctx.db, deliveryId, msg);
      failures.push({ ...recipient, error: msg });
    }
  });

  await Promise.all(recipients.map(sendOne));

  const reached = successes.map(({ userId }) => userId);
  await noteBotCanMessage(ctx.db, reached, true, ctx.log);
  await noteBotCanMessage(ctx.db, refused, false, ctx.log);

  await finalizeBroadcast(ctx.db, broadcastId, {
    successCount: successes.length,
    failCount: failures.length,
  });

  return {
    broadcastId,
    successCount: successes.length,
    failCount: failures.length,
    successes,
    failures,
  };
}
