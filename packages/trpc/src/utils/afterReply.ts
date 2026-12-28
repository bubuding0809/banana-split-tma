import { waitUntil } from "@vercel/functions";
import { Prisma } from "@dko/database";
import { flush, type Logger } from "@repo/logger";
import type { Api } from "grammy";
import type { Db } from "../trpc.js";

/**
 * Runs work that the caller does not have to wait for, such as Telegram
 * messages. Failures are logged as `failedEvent` and never thrown. Returns
 * when it is done, for the few callers that do wait.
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
  return done;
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

interface NotifiedExpense {
  id: string;
  createdAt: Date;
  telegramMessageId: bigint | null;
}

/** Whether the message about a new expense may still be on its way. */
export const mayBeSending = (expense: NotifiedExpense) =>
  !expense.telegramMessageId &&
  Date.now() - expense.createdAt.getTime() < SENDING_MS;

/**
 * The message id of an expense, after waiting for one that may be on its way.
 * Null when there is no message, undefined when the expense is gone.
 */
export const findMessageId = async (
  db: Db,
  expense: NotifiedExpense
): Promise<bigint | null | undefined> => {
  let messageId = expense.telegramMessageId;
  while (mayBeSending({ ...expense, telegramMessageId: messageId })) {
    await new Promise((resolve) => setTimeout(resolve, CHECK_EVERY_MS));
    const current = await db.expense.findUnique({
      where: { id: expense.id },
      select: { telegramMessageId: true },
    });
    if (!current) return undefined;
    messageId = current.telegramMessageId;
  }
  return messageId;
};
