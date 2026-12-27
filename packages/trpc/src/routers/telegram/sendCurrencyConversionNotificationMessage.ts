import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { Db, trpcLogger } from "../../trpc.js";
import { Decimal } from "decimal.js";
import type { Api } from "grammy";
import { sendGroupNotice } from "../../services/groupNotice.js";
import { getAllCurrencies } from "../../utils/currencyApi.js";
import { mentionMarkdown, escapeMarkdown } from "../../utils/telegram.js";

const inputSchema = z.object({
  chatId: z.number(),
  actorUserId: z.number(),
  actorName: z.string().min(1, "Actor name is required"),
  actorUsername: z.string().optional(),
  fromCurrency: z.string().length(3, "fromCurrency must be a 3-letter code"),
  toCurrency: z.string().length(3, "toCurrency must be a 3-letter code"),
  rate: z.number().positive("Rate must be positive"),
  convertedExpenses: z.number().int().nonnegative(),
  convertedSettlements: z.number().int().nonnegative(),
  convertedTransfers: z.number().default(0),
  threadId: z.number().optional(),
  // Skip the message entirely when nothing actually got converted (caller
  // can short-circuit, but the flag keeps the contract explicit).
  force: z.boolean().default(false),
});

const countOf = (count: number, noun: string) =>
  count > 0 ? `${count} ${noun}${count === 1 ? "" : "s"}` : undefined;

const listOf = (parts: string[]) =>
  parts.length > 1
    ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}`
    : parts.join("");

/** Four decimals, or two digits for a rate too small for those. */
const formatRate = (rate: number) => {
  const value = new Decimal(rate);
  return (
    value.lt(0.001) ? value.toSignificantDigits(2) : value.toDecimalPlaces(4)
  ).toFixed();
};

const currency = (code: string) => {
  const flag = getAllCurrencies().find((c) => c.code === code)?.flag;
  return `${flag ? `${flag} ` : ""}*${escapeMarkdown(code, 2)}*`;
};

/**
 * Posts a "currency converted" announcement in the chat after a bulk
 * conversion completes. Skipped for private chats (no group to notify)
 * and when nothing was converted, unless `force` is set.
 */
export const sendCurrencyConversionNotificationMessageHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Api,
  log: Logger = trpcLogger
) => {
  if (input.chatId === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Invalid chat ID. Cannot send message to chat ID 0.",
    });
  }

  const totalConverted =
    input.convertedExpenses +
    input.convertedSettlements +
    input.convertedTransfers;
  if (totalConverted === 0 && !input.force) {
    return null;
  }

  // Currency conversion in a personal chat is a self-action — no group
  // to notify. Skip silently to avoid sending a message to one's own DM.
  const chat = await db.chat.findUnique({
    where: { id: BigInt(input.chatId) },
    select: { type: true },
  });
  if (!chat) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: "Chat not found",
    });
  }
  if (chat.type === "private") {
    return null;
  }

  const converted = [
    countOf(input.convertedExpenses, "expense"),
    countOf(input.convertedSettlements, "payment"),
    countOf(input.convertedTransfers, "transfer"),
  ].filter((part) => part !== undefined);
  const rate = `1 ${input.fromCurrency} ≈ ${formatRate(input.rate)} ${input.toCurrency}`;
  const details = converted.length
    ? `${listOf(converted)}, at ${rate}.`
    : `${rate}.`;
  const actor = mentionMarkdown(input.actorUserId, input.actorName, 2);
  const caption =
    `${actor} converted ${currency(input.fromCurrency)} to ${currency(input.toCurrency)}\\.\n` +
    escapeMarkdown(details, 2);

  try {
    return await sendGroupNotice(
      {
        chatId: input.chatId,
        threadId: input.threadId,
        clip: "notice-currency.mp4",
        caption,
      },
      teleBot,
      log
    );
  } catch (error) {
    log.error(
      { err: error },
      "telegram.currencyConversionNotification.send.failed"
    );
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Failed to send currency conversion notification: ${
        error instanceof Error ? error.message : "Unknown error"
      }`,
      cause: error,
    });
  }
};
