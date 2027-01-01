import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { Db, protectedProcedure, trpcLogger } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import {
  toNumber,
  toDecimal,
  FINANCIAL_THRESHOLDS,
} from "../../utils/financial.js";
import { validateCurrency } from "../../utils/currencyApi.js";
import { assertUsersInChat } from "../../utils/chatValidation.js";
import { sendSettlementNotificationMessageHandler } from "../telegram/sendSettlementNotificationMessage.js";
import { afterReply, storeMessageId } from "../../utils/afterReply.js";
import type { Api } from "grammy";

export const inputSchema = z.object({
  // Chosen by a client that shows the payment before it is saved.
  id: z.string().uuid().optional(),
  chatId: z.number().transform((val) => BigInt(val)),
  senderId: z.number().transform((val) => BigInt(val)),
  receiverId: z.number().transform((val) => BigInt(val)),
  amount: z.number().positive("Amount must be positive"),
  currency: z
    .string()
    .toUpperCase()
    .optional()
    .refine((val) => !val || validateCurrency(val), "Invalid currency code"),
  description: z.string().max(255, "Description too long").optional(),
  sendNotification: z.boolean().default(false),
  creditorName: z.string().optional(),
  creditorUsername: z.string().optional(),
  debtorName: z.string().optional(),
  threadId: z.number().optional(),
  notificationKind: z.enum(["settle_up", "payment"]).default("settle_up"),
  date: z.coerce.date().optional(),
});

export const outputSchema = z.object({
  id: z.string(),
  chatId: z.preprocess((arg) => String(arg), z.string()),
  senderId: z.preprocess((arg) => String(arg), z.string()),
  receiverId: z.preprocess((arg) => String(arg), z.string()),
  amount: z.number(),
  currency: z.string(),
  description: z.string().nullable(),
  date: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const createSettlementHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Api,
  log: Logger = trpcLogger,
  callerUserId?: number
) => {
  try {
    let currency = input.currency;
    if (!currency) {
      const chat = await db.chat.findUnique({
        where: { id: input.chatId },
        select: { baseCurrency: true },
      });

      if (!chat) {
        throw new TRPCError({
          code: "NOT_FOUND",
          message: "Chat not found",
        });
      }

      currency = chat.baseCurrency;
    }

    // Validate amount using Decimal for precision
    const amountDecimal = toDecimal(input.amount);

    // Ensure amount meets minimum threshold
    if (amountDecimal.lessThanOrEqualTo(FINANCIAL_THRESHOLDS.DISPLAY)) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Settlement amount must be at least $${FINANCIAL_THRESHOLDS.DISPLAY.toFixed(2)}`,
      });
    }

    if (input.senderId === input.receiverId) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "Cannot create settlement with yourself",
      });
    }

    // Verify both users exist in the specified chat
    await assertUsersInChat(db, input.chatId, [
      input.senderId,
      input.receiverId,
    ]);

    // Create the settlement
    const settlement = await db.settlement.create({
      data: {
        id: input.id,
        chatId: input.chatId,
        senderId: input.senderId,
        receiverId: input.receiverId,
        amount: toNumber(amountDecimal),
        currency: currency,
        description: input.description || null,
        ...(input.date ? { date: input.date } : {}),
      },
    });

    // Send notification if requested (handler gates on chat.notifyOnSettlement)
    const { creditorName, debtorName } = input;
    if (input.sendNotification && creditorName && debtorName) {
      const notify = async () => {
        const messageId = await sendSettlementNotificationMessageHandler(
          {
            chatId: Number(input.chatId),
            creditorUserId: Number(input.receiverId), // creditor receives the money
            creditorName,
            creditorUsername: input.creditorUsername,
            debtorName,
            debtorUserId: Number(input.senderId),
            amount: input.amount,
            currency: settlement.currency,
            description:
              input.notificationKind === "payment"
                ? input.description
                : undefined,
            threadId: input.threadId,
            force: false,
            kind: input.notificationKind,
            // Tag whoever did NOT record it. Receiver recorded → tag payer.
            // Payer recorded, or no caller (API key) → tag receiver.
            mentionTarget:
              callerUserId !== undefined &&
              BigInt(callerUserId) === input.receiverId
                ? "debtor"
                : "creditor",
            settlementId: settlement.id,
          },
          db,
          teleBot
        );

        // Persist the Telegram message ID so deleteSettlement can clean
        // up the notification when this settlement is later deleted.
        if (messageId) {
          await storeMessageId(
            () =>
              db.settlement.update({
                where: { id: settlement.id },
                data: { telegramMessageId: BigInt(messageId) },
              }),
            teleBot,
            Number(input.chatId),
            messageId
          );
        }
      };
      afterReply(notify, log, "telegram.settlementNotification.failed");
    }

    return {
      ...settlement,
      chatId: Number(settlement.chatId),
      senderId: Number(settlement.senderId),
      receiverId: Number(settlement.receiverId),
      amount: Number(settlement.amount),
      currency: settlement.currency,
    };
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error;
    }

    // Sent again, because the answer to the first time got lost.
    if (
      input.id &&
      error instanceof Error &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This payment was already saved",
        cause: error,
      });
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to create settlement",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "POST",
      path: "/settlement",
      contentTypes: ["application/json"],
      tags: ["settlement"],
      summary: "Create a new settlement",
      description: "Record a debt settlement between two users in a chat",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    const callerId =
      "user" in ctx.session && ctx.session.user?.id !== undefined
        ? Number(ctx.session.user.id)
        : undefined;
    return createSettlementHandler(
      input,
      ctx.db,
      ctx.teleBot,
      ctx.log,
      callerId
    );
  });
