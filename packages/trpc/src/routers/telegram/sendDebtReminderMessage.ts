import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { protectedProcedure, trpcLogger, type Db } from "../../trpc.js";
import {
  assertChatAccess,
  assertNotChatScoped,
} from "../../middleware/chatScope.js";
import type { Api } from "grammy";
import { getBaseCurrency } from "../../utils/chatValidation.js";
import { mentionMarkdown, escapeMarkdown } from "../../utils/telegram.js";
import { formatCurrencyWithCode } from "../../utils/financial.js";

const inputSchema = z.object({
  chatId: z.number(),
  debtorUserId: z.number(),
  debtorName: z.string().min(1, "Debtor name is required"),
  debtorUsername: z.string().optional(),
  creditorName: z.string().min(1, "Creditor name is required"),
  amount: z.number().positive("Amount must be positive"),
  currency: z
    .string()
    .toUpperCase()
    .length(3, "Currency must be a 3-letter code")
    .optional()
    .describe("Defaults to the base currency of the chat"),
  threadId: z.number().optional(),
});

export const sendDebtReminderMessageHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Api,
  log: Logger = trpcLogger
) => {
  const currency =
    input.currency ?? (await getBaseCurrency(db, BigInt(input.chatId)));
  const formattedAmount = escapeMarkdown(
    formatCurrencyWithCode(input.amount, currency),
    2
  );

  // Escape names for MarkdownV2
  const escapedCreditorName = escapeMarkdown(input.creditorName, 2);

  // Create user mention - prefer username if available, otherwise use name with user ID
  let debtorMention: string;
  try {
    debtorMention = mentionMarkdown(input.debtorUserId, input.debtorName, 2); // Already escaped in mentionMarkdown
  } catch (error) {
    // Fallback to escaped plain name if mention creation fails
    debtorMention = escapeMarkdown(input.debtorName, 2);
  }

  // Create the reminder message with pre-escaped components
  const message = `💁 Hey ${debtorMention}, you still owe ${escapedCreditorName} ${formattedAmount}\\. Don't forget to settle up\\!`;

  // Send the message directly (no additional escaping needed)
  try {
    const sentMessage = await teleBot.sendMessage(input.chatId, message, {
      parse_mode: "MarkdownV2",
      message_thread_id: input.threadId,
    });

    return sentMessage.message_id;
  } catch (error) {
    log.error({ err: error }, "telegram.debtReminder.send.failed");
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Failed to send message: ${error instanceof Error ? error.message : "Unknown error"}`,
      cause: error,
    });
  }
};

export default protectedProcedure
  .input(inputSchema)
  .mutation(async ({ input, ctx }) => {
    assertNotChatScoped(ctx.session);
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return sendDebtReminderMessageHandler(input, ctx.db, ctx.teleBot, ctx.log);
  });
