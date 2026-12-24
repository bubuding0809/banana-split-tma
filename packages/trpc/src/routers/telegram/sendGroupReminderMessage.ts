import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { protectedProcedure, trpcLogger } from "../../trpc.js";
import {
  assertChatAccess,
  assertNotChatScoped,
} from "../../middleware/chatScope.js";
import type { Api } from "grammy";
import {
  escapeMarkdown,
  mentionMarkdown,
  createDeepLinkedUrl,
  toBase64Url,
  inlineKeyboard,
} from "../../utils/telegram.js";
import { formatCurrencyWithCode } from "../../utils/financial.js";
import { getChatHandler } from "../chat/getChat.js";
import { getSimplifiedDebtsHandler } from "../chat/getSimplifiedDebts.js";
import { getBulkChatDebtsHandler } from "../chat/getBulkChatDebts.js";
import { getMembersHandler } from "../chat/getMembers.js";
import { getCurrenciesWithBalanceHandler } from "../currency/getCurrenciesWithBalance.js";

const inputSchema = z.object({
  chatId: z.string().min(1, "Chat ID is required"),
});

const outputSchema = z.object({
  messageId: z
    .number()
    .nullable()
    .describe("ID of the sent message, null if no message was sent"),
  success: z.boolean().describe("Whether the operation was successful"),
  timestamp: z.date().describe("When the operation was completed"),
  reason: z
    .string()
    .optional()
    .describe("Reason why no message was sent (when messageId is null)"),
});

export const sendGroupReminderMessageHandler = async (
  input: z.infer<typeof inputSchema>,
  teleBot: Api,
  db: any,
  log: Logger = trpcLogger
) => {
  // Convert string chatId to number for database queries
  let chatIdNumber: number;
  try {
    chatIdNumber = parseInt(input.chatId, 10);
    if (isNaN(chatIdNumber)) {
      throw new Error("Invalid chat ID format");
    }
  } catch (error) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Invalid chat ID: ${input.chatId}. Must be a numeric string.`,
    });
  }

  log.info(
    { chat_id: String(chatIdNumber) },
    "telegram.groupReminder.send.start"
  );

  // Parallel fetch of initial data for better performance
  const [chat, currenciesWithBalance, members] = await Promise.all([
    getChatHandler({ chatId: chatIdNumber }, db),
    getCurrenciesWithBalanceHandler(
      { userId: BigInt(0), chatId: BigInt(chatIdNumber) }, // Use dummy userId since we want all currencies
      db
    ),
    getMembersHandler({ chatId: chatIdNumber }, db),
  ]);

  if (!chat) {
    log.warn(
      { chat_id: String(chatIdNumber), reason: "chat_not_found_in_db" },
      "telegram.groupReminder.send.skipped"
    );
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `Chat not found: ${input.chatId}`,
    });
  }

  if (currenciesWithBalance.length === 0) {
    log.info(
      {
        chat_id: String(chatIdNumber),
        reason: "no_currencies_with_balance",
        member_count: members?.length ?? 0,
      },
      "telegram.groupReminder.send.skipped"
    );
    return {
      messageId: null,
      success: true,
      timestamp: new Date(),
      reason: "No currencies with balances found in chat",
    };
  }

  if (!members || members.length === 0) {
    log.info(
      {
        chat_id: String(chatIdNumber),
        reason: "no_members",
        currency_count: currenciesWithBalance.length,
      },
      "telegram.groupReminder.send.skipped"
    );
    return {
      messageId: null,
      success: true,
      timestamp: new Date(),
      reason: "No members found in chat",
    };
  }

  const memberMap = new Map(members.map((m) => [Number(m.id), m]));

  let debtSummary: Array<{
    debtorId: number;
    creditorId: number;
    amount: number;
    currency: string;
  }> = [];

  // Conditional debt fetching based on debtSimplificationEnabled
  if (chat.debtSimplificationEnabled) {
    // Use simplified debts with parallel processing
    const currencies = currenciesWithBalance.map((c) => c.currency.code);
    const simplifiedDebtsResults = await Promise.all(
      currencies.map((currency) =>
        getSimplifiedDebtsHandler({ chatId: chatIdNumber, currency }, db)
      )
    );

    // Process all simplified debts results
    simplifiedDebtsResults.forEach((result, index) => {
      const currency = currencies[index];
      if (!currency) return;

      for (const debt of result.simplifiedDebts) {
        if (debt.amount > 0.01) {
          // Only include significant amounts
          debtSummary.push({
            debtorId: debt.fromUserId,
            creditorId: debt.toUserId,
            amount: debt.amount,
            currency,
          });
        }
      }
    });
  } else {
    // Use bulk debt calculation - MUCH faster than individual queries
    const currencies = currenciesWithBalance.map((c) => c.currency.code);
    const bulkDebtsResult = await getBulkChatDebtsHandler(
      { chatId: chatIdNumber, currencies },
      db
    );

    debtSummary = bulkDebtsResult.debts;
  }

  if (debtSummary.length === 0) {
    log.info(
      {
        chat_id: String(chatIdNumber),
        reason: "no_outstanding_debts",
        member_count: members.length,
        currency_count: currenciesWithBalance.length,
        debt_simplification: chat.debtSimplificationEnabled,
      },
      "telegram.groupReminder.send.skipped"
    );
    return {
      messageId: null,
      success: true,
      timestamp: new Date(),
      reason: "No outstanding debts",
    };
  }

  // Group debts by debtor
  const debtsByDebtor = new Map<
    number,
    Array<{ creditorId: number; amount: number; currency: string }>
  >();

  for (const debt of debtSummary) {
    if (!debtsByDebtor.has(debt.debtorId)) {
      debtsByDebtor.set(debt.debtorId, []);
    }
    debtsByDebtor.get(debt.debtorId)!.push({
      creditorId: debt.creditorId,
      amount: debt.amount,
      currency: debt.currency,
    });
  }

  // Format the message
  let messageLines = ["⏰ *Outstanding debts*"];

  for (const [debtorId, creditors] of debtsByDebtor.entries()) {
    const debtor = memberMap.get(debtorId);
    if (!debtor) continue;

    // Create user mention for debtor
    let debtorMention: string;
    try {
      debtorMention = mentionMarkdown(
        debtorId,
        debtor.username || debtor.firstName || "Unknown",
        2
      );
    } catch (error) {
      debtorMention = escapeMarkdown(
        debtor.username || debtor.firstName || "Unknown",
        2
      );
    }

    messageLines.push(`\n🙇 ${debtorMention}`);

    // Sort creditors by name for consistent ordering
    creditors.sort((a, b) => {
      const creditorA = memberMap.get(a.creditorId);
      const creditorB = memberMap.get(b.creditorId);
      const nameA = creditorA?.username || creditorA?.firstName || "Unknown";
      const nameB = creditorB?.username || creditorB?.firstName || "Unknown";
      return nameA.localeCompare(nameB);
    });

    creditors.forEach((creditor, index) => {
      const creditorMember = memberMap.get(creditor.creditorId);
      if (!creditorMember) return;

      const formattedAmount = escapeMarkdown(
        formatCurrencyWithCode(creditor.amount, creditor.currency),
        2
      );
      const prefix = index === creditors.length - 1 ? "┗" : "┣";

      messageLines.push(
        `${prefix} Owes ${escapeMarkdown(creditorMember.firstName, 2)}: ${formattedAmount}`
      );
    });
  }

  if (chat.debtSimplificationEnabled) {
    messageLines.push(
      "\n>Debts simplification is enabled\\. What you see is the minimal set of debts to settle among members\\."
    );
  }

  // This message is a snapshot; debts re-balance as members settle in-app.
  messageLines.push(
    "\n⚠️ *Always confirm in app before paying\\. Debts may have changed\\.*"
  );

  const messageContent = messageLines.join("\n");

  // Create deep link to mini app
  const chatContext = {
    chat_id: String(chatIdNumber),
    chat_type: chat.type === "private" ? "p" : "g",
  };
  const base64EncodedChatContext = toBase64Url(JSON.stringify(chatContext));
  const botInfo = await teleBot.getMe();
  const deepLink = createDeepLinkedUrl(
    botInfo.username,
    base64EncodedChatContext,
    "app"
  );
  const keyboard = inlineKeyboard([{ text: "View Debts 💰", url: deepLink }]);

  try {
    const sentMessage = await teleBot.sendMessage(
      chatIdNumber,
      messageContent,
      {
        parse_mode: "MarkdownV2",
        message_thread_id: chat.threadId || undefined,
        ...keyboard,
      }
    );

    log.info(
      {
        chat_id: String(chatIdNumber),
        message_id: sentMessage.message_id,
        debtor_count: debtsByDebtor.size,
        currency_count: currenciesWithBalance.length,
        debt_simplification: chat.debtSimplificationEnabled,
      },
      "telegram.groupReminder.send.success"
    );

    return {
      messageId: sentMessage.message_id,
      success: true,
      timestamp: new Date(),
    };
  } catch (error) {
    log.error(
      { err: error, chat_id: String(chatIdNumber) },
      "telegram.groupReminder.send.failed"
    );

    // Handle specific Telegram API errors
    if (error instanceof Error) {
      if (error.message.includes("chat not found")) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: `Chat not found: ${input.chatId}`,
        });
      }
      if (error.message.includes("bot is not a member")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `Bot is not a member of chat: ${input.chatId}`,
        });
      }
      if (error.message.includes("group is deactivated")) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: `Group is deactivated: ${input.chatId}`,
        });
      }
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: `Failed to send group reminder message: ${error instanceof Error ? error.message : "Unknown error"}`,
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "POST",
      path: "/telegram/group-reminder/send",
      tags: ["telegram", "reminders"],
      summary: "Send group reminder message",
      description:
        "Sends a reminder message to a Telegram group. Can be used by automated systems like AWS Lambda to send scheduled reminders.",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    assertNotChatScoped(ctx.session);
    await assertChatAccess(ctx.session, ctx.db, Number(input.chatId));
    return sendGroupReminderMessageHandler(input, ctx.teleBot, ctx.db, ctx.log);
  });
