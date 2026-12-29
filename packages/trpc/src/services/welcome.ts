import { InputFile, type Api } from "grammy";
import type { InlineKeyboardMarkup } from "grammy/types";
import type { Logger } from "@repo/logger";
import { isRefused } from "../utils/botMessages.js";
import { buildMiniAppUrl } from "../utils/counterpartyDeepLink.js";
import { encodeV1DeepLink } from "../utils/deepLinkProtocol.js";
import { escapeMarkdown } from "../utils/telegram.js";
import { welcomePicture } from "./welcomePicture.js";

/**
 * - `first`: they allowed the bot in the app, or found it by themselves
 * - `fromApp`: the app sent them to the chat, and they have to go back
 * - `back`: they were here before
 */
export type WelcomeKind = "first" | "fromApp" | "back";

interface Person {
  id: number;
  firstName: string;
}

const YOUR_PAGE =
  "Your page shows who owes who across all your groups, plus your own spending\\.";
const TRY_IT = "Log your own right here\\. Just send *15 lunch*\\.";

export const welcomeText = (kind: WelcomeKind, firstName: string): string => {
  const name = escapeMarkdown(firstName, 2);
  if (kind === "fromApp")
    return [
      `*You're in, ${name}\\! 🎉*\nSwipe back to carry on in the app\\.`,
      YOUR_PAGE,
    ].join("\n\n");
  const hello =
    kind === "back" ? `*Welcome back, ${name}\\! 🍌*` : `*Hey ${name}\\! 🍌*`;
  return [`${hello}\n${YOUR_PAGE}`, TRY_IT].join("\n\n");
};

export const welcomeButtons = (
  botUsername: string,
  userId: number
): InlineKeyboardMarkup => ({
  inline_keyboard: [
    [
      {
        text: "🙂 Open my page",
        url: buildMiniAppUrl(
          botUsername,
          encodeV1DeepLink(BigInt(userId), "p")
        ),
      },
    ],
    [
      {
        text: "➕ Add to group",
        url: `https://t.me/${botUsername}?startgroup=true`,
      },
    ],
  ],
});

/** The bot's hello, the same from the app and from /start. */
export const sendWelcome = async (
  {
    api,
    log,
    botUsername,
  }: {
    api: Pick<Api, "sendMessage" | "sendPhoto">;
    log: Pick<Logger, "warn">;
    botUsername: string;
  },
  { id, firstName }: Person,
  kind: WelcomeKind
): Promise<void> => {
  const text = welcomeText(kind, firstName);
  const options = {
    parse_mode: "MarkdownV2" as const,
    reply_markup: welcomeButtons(botUsername, id),
  };
  if (kind !== "back") {
    try {
      await api.sendPhoto(id, new InputFile(welcomePicture, "hey.jpg"), {
        caption: text,
        ...options,
      });
      return;
    } catch (err) {
      if (isRefused(err)) throw err;
      // The words matter more than the picture.
      log.warn({ err }, "user.welcome.picture.failed");
    }
  }
  await api.sendMessage(id, text, options);
};
