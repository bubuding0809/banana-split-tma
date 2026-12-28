import type { Logger } from "@repo/logger";
import { type Api, GrammyError, InputFile } from "grammy";
import {
  createDeepLinkedUrl,
  inlineKeyboard,
  toBase64Url,
} from "../utils/telegram.js";
import { fetchClip } from "./clip.js";

interface GroupNotice {
  chatId: number;
  threadId?: number;
  /** In `apps/lambda/public`. */
  clip: string;
  /** In MarkdownV2. */
  caption: string;
}

/**
 * Tells a group about a big change to all its balances: a short clip of what
 * happens, a caption, and a button to the balances. Everyday messages are text.
 */
export async function sendGroupNotice(
  { chatId, threadId, clip, caption }: GroupNotice,
  teleBot: Api,
  log: Logger
): Promise<number> {
  const options = {
    parse_mode: "MarkdownV2" as const,
    message_thread_id: threadId,
    ...(await balancesButton(chatId, teleBot, log)),
  };
  const buffer = await fetchClip(clip, log);
  if (buffer) {
    try {
      const sent = await teleBot.sendAnimation(
        chatId,
        new InputFile(buffer, clip),
        { caption, ...options }
      );
      return sent.message_id;
    } catch (err) {
      // Telegram refused it: some groups allow text only. After any other
      // error it may have arrived, and a second message would be one too many.
      if (!(err instanceof GrammyError)) throw err;
      log.warn({ err, clip }, "telegram.groupNotice.clip.refused");
    }
  }
  const sent = await teleBot.sendMessage(chatId, caption, options);
  return sent.message_id;
}

const balancesButton = async (chatId: number, teleBot: Api, log: Logger) => {
  try {
    const { username } = await teleBot.getMe();
    const context = toBase64Url(
      JSON.stringify({
        chat_id: String(chatId),
        chat_type: chatId < 0 ? "g" : "p",
      })
    );
    return inlineKeyboard([
      {
        text: "See balances",
        url: createDeepLinkedUrl(username, context, "app"),
      },
    ]);
  } catch (err) {
    log.warn({ err }, "telegram.groupNotice.button.failed");
    return {};
  }
};
