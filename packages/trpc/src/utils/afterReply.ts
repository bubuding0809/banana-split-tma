import { waitUntil } from "@vercel/functions";
import { Prisma } from "@dko/database";
import { flush, type Logger } from "@repo/logger";
import type { Api } from "grammy";
import type { Db } from "../trpc.js";

/**
 * Runs work that the caller does not have to wait for, such as Telegram
 * messages. Failures are logged as `failedEvent` and never thrown.
 */
export const afterReply = (
  work: () => Promise<unknown>,
  log: Logger,
  failedEvent: string
) => {
  const done = work()
    .catch((err: unknown) => log.error({ err }, failedEvent))
    // The flush at the end of the request may already have happened.
    .then(() => flush())
    .catch(() => undefined);
  // Keeps Vercel from freezing the server first. Does nothing elsewhere.
  waitUntil(done);
};

/**
 * Stores the id of a message that was just sent. If what it is about was
 * deleted in the meantime, nothing else knows the message, so remove it.
 */
export const storeMessageId = async (
  store: () => Promise<unknown>,
  teleBot: Api,
  chatId: number,
  messageId: number
) => {
  try {
    await store();
  } catch (error) {
    const isGone =
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025";
    if (!isGone) throw error;
    await teleBot.deleteMessage(chatId, messageId);
  }
};

const SENDING_MS = 10_000;
const CHECK_EVERY_MS = 300;

/**
 * The message id of an expense. A new expense may still be sending its
 * message, so this waits for it until the expense is ten seconds old.
 */
export const findMessageId = async (
  db: Db,
  expense: { id: string; createdAt: Date; telegramMessageId: bigint | null }
): Promise<bigint | null> => {
  let messageId = expense.telegramMessageId;
  while (!messageId && Date.now() - expense.createdAt.getTime() < SENDING_MS) {
    await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
    const current = await db.expense.findUnique({
      where: { id: expense.id },
      select: { telegramMessageId: true },
    });
    if (!current) return null;
    messageId = current.telegramMessageId;
  }
  return messageId;
};
