import type { Chat } from "@dko/database";
import type { Logger } from "@repo/logger";
import type { Api } from "grammy";
import { sendGroupNotice } from "../../services/groupNotice.js";
import { mentionMarkdown } from "../../utils/telegram.js";

/** Nobody, when a key changed it and not a person. */
export type SimplifyActor = { id: number; first_name: string } | null;

const captionFor = (on: boolean, actor: SimplifyActor) => {
  const state = on ? "on" : "off";
  const what = actor
    ? `${mentionMarkdown(actor.id, actor.first_name, 2)} turned ${state} *Simplify debts*`
    : `*Simplify debts* is now ${state}`;
  const meaning = on
    ? "Fewer payments, same totals for everyone"
    : "You pay each person you owe again";
  return `${what}\\.\n${meaning}\\.`;
};

/** Tells a group that its debts are now simplified, or no longer. */
export async function sendSimplifyNotice(
  chat: Pick<Chat, "id" | "type" | "threadId" | "debtSimplificationEnabled">,
  actor: SimplifyActor,
  teleBot: Api,
  log: Logger
) {
  if (chat.type === "private") return;
  const on = chat.debtSimplificationEnabled;
  try {
    await sendGroupNotice(
      {
        chatId: Number(chat.id),
        threadId: chat.threadId ? Number(chat.threadId) : undefined,
        clip: `notice-simplify-${on ? "on" : "off"}.mp4`,
        caption: captionFor(on, actor),
      },
      teleBot,
      log
    );
  } catch (err) {
    // The setting is saved, which matters more.
    log.error({ err }, "telegram.simplifyNotice.failed");
  }
}
