import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { Db, protectedProcedure, trpcLogger } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { SplitMode } from "@dko/database";
import { BASE_CATEGORIES } from "@repo/categories";
import { Decimal } from "decimal.js";
import {
  toNumber,
  sumAmounts,
  FINANCIAL_THRESHOLDS,
} from "../../utils/financial.js";
import { validateCurrency } from "../../utils/currencyApi.js";
import { assertUsersInChat } from "../../utils/chatValidation.js";
import { sendExpenseNotificationMessageHandler } from "../telegram/sendExpenseNotificationMessage.js";
import { afterReply, storeMessageId } from "../../utils/afterReply.js";
import type { Api } from "grammy";

export const inputSchema = z.object({
  // Chosen by a client that shows the expense before it is saved.
  id: z.string().uuid().optional(),
  chatId: z.number().transform((val) => BigInt(val)),
  creatorId: z.number().transform((val) => BigInt(val)),
  payerId: z.number().transform((val) => BigInt(val)),
  description: z
    .string()
    .min(1, "Description is required")
    .max(60, "Description too long"),
  amount: z.number().positive("Amount must be positive"),
  date: z
    .date()
    .optional()
    .refine(
      (date) => !date || date <= new Date(),
      "Expense date cannot be in the future"
    ),
  currency: z
    .string()
    .toUpperCase()
    .optional()
    .refine((val) => !val || validateCurrency(val), "Invalid currency code"),
  splitMode: z.nativeEnum(SplitMode),
  participantIds: z
    .array(z.number().transform((val) => BigInt(val)))
    .min(1, "At least one participant required"),
  customSplits: z
    .array(
      z.object({
        userId: z.number().transform((val) => BigInt(val)),
        amount: z.number().positive("Split amount must be positive"),
      })
    )
    .optional(),
  categoryId: z
    .string()
    .trim()
    .refine(
      (v) => v.startsWith("base:") || v.startsWith("chat:"),
      "categoryId must start with 'base:' or 'chat:'"
    )
    .nullable()
    .optional(),
  sendNotification: z.boolean().default(true),
  threadId: z.number().optional(),
  recurringTemplateId: z.string().uuid().optional(),
});

export const outputSchema = z.object({
  id: z.string(),
  chatId: z.preprocess((arg) => String(arg), z.string()),
  creatorId: z.preprocess((arg) => String(arg), z.string()),
  payerId: z.preprocess((arg) => String(arg), z.string()),
  description: z.string(),
  amount: z.number(),
  currency: z.string(),
  splitMode: z.nativeEnum(SplitMode),
  date: z.date(),
  createdAt: z.date(),
  updatedAt: z.date(),
  categoryId: z.string().nullable(),
});

// Common validation functions
const validateCustomSplitsExist = (
  customSplits: { userId: bigint; amount: number }[] | undefined,
  mode: string
): { userId: bigint; amount: number }[] => {
  if (!customSplits || customSplits.length === 0) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Custom splits required for ${mode} mode`,
    });
  }
  return customSplits;
};

const validateAllParticipantsCovered = (
  customSplits: { userId: bigint; amount: number }[],
  participantIds: bigint[]
): void => {
  const splitUserIds = new Set(customSplits.map((s) => s.userId.toString()));
  const participantUserIds = new Set(participantIds.map((id) => id.toString()));

  if (
    splitUserIds.size !== participantUserIds.size ||
    ![...splitUserIds].every((id) => participantUserIds.has(id))
  ) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "All participants must have splits defined",
    });
  }
};

// Split mode handlers
const calculateEqualSplits = (
  amount: number,
  participantIds: bigint[]
): { userId: bigint; amount: number }[] => {
  const amountDecimal = new Decimal(amount);
  const participantCount = new Decimal(participantIds.length);
  const splitAmount = amountDecimal.dividedBy(participantCount);

  return participantIds.map((userId) => ({
    userId,
    amount: toNumber(splitAmount),
  }));
};

const calculateExactSplits = (
  amount: number,
  participantIds: bigint[],
  customSplits: { userId: bigint; amount: number }[]
): { userId: bigint; amount: number }[] => {
  validateAllParticipantsCovered(customSplits, participantIds);

  for (const split of customSplits) {
    if (split.amount <= 0) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "All split amounts must be positive",
      });
    }
    if (split.amount > amount) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Individual split amount (${split.amount}) cannot exceed total expense amount (${amount})`,
      });
    }
  }

  // Validate split totals equal the expense amount using precise Decimal arithmetic
  const splitAmounts = customSplits.map((split) => split.amount);
  const totalSplitAmountDecimal = sumAmounts(splitAmounts);
  const amountDecimal = new Decimal(amount);
  const difference = totalSplitAmountDecimal.minus(amountDecimal).abs();

  if (difference.greaterThan(FINANCIAL_THRESHOLDS.DISPLAY)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Split amounts (${totalSplitAmountDecimal.toFixed(2)}) must equal total expense amount (${amountDecimal.toFixed(2)})`,
    });
  }

  return customSplits;
};

const calculatePercentageSplits = (
  amount: number,
  participantIds: bigint[],
  customSplits: { userId: bigint; amount: number }[]
): { userId: bigint; amount: number }[] => {
  validateAllParticipantsCovered(customSplits, participantIds);

  for (const split of customSplits) {
    if (split.amount <= 0 || split.amount > 100) {
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: "All percentages must be between 0 and 100",
      });
    }
  }

  // Validate percentages sum to 100% using precise Decimal arithmetic
  const percentages = customSplits.map((split) => split.amount);
  const totalPercentageDecimal = sumAmounts(percentages);
  const hundredDecimal = new Decimal(100);
  const difference = totalPercentageDecimal.minus(hundredDecimal).abs();

  if (difference.greaterThan(FINANCIAL_THRESHOLDS.DISPLAY)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: `Percentages (${totalPercentageDecimal.toFixed(2)}%) must sum to 100%`,
    });
  }

  // Convert percentages to dollar amounts using precise Decimal arithmetic
  const amountDecimal = new Decimal(amount);
  return customSplits.map((split) => {
    const percentageDecimal = new Decimal(split.amount);
    const dollarAmount = percentageDecimal.dividedBy(100).times(amountDecimal);
    return {
      userId: split.userId,
      amount: toNumber(dollarAmount),
    };
  });
};

const calculateSharesSplits = (
  amount: number,
  participantIds: bigint[],
  customSplits: { userId: bigint; amount: number }[]
): { userId: bigint; amount: number }[] => {
  validateAllParticipantsCovered(customSplits, participantIds);

  // Calculate total shares using precise Decimal arithmetic
  const shares = customSplits.map((split) => split.amount);
  const totalSharesDecimal = sumAmounts(shares);

  if (totalSharesDecimal.lessThanOrEqualTo(0)) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Total shares must be greater than zero",
    });
  }

  // Convert shares to proportional dollar amounts using precise Decimal arithmetic
  const amountDecimal = new Decimal(amount);
  return customSplits.map((split) => {
    const shareDecimal = new Decimal(split.amount);
    const dollarAmount = shareDecimal
      .dividedBy(totalSharesDecimal)
      .times(amountDecimal);
    return {
      userId: split.userId,
      amount: toNumber(dollarAmount),
    };
  });
};

const calculateSplits = (
  amount: number,
  splitMode: SplitMode,
  participantIds: bigint[],
  customSplits?: { userId: bigint; amount: number }[]
): { userId: bigint; amount: number }[] => {
  switch (splitMode) {
    case SplitMode.EQUAL:
      return calculateEqualSplits(amount, participantIds);

    case SplitMode.EXACT: {
      const validatedSplits = validateCustomSplitsExist(customSplits, "EXACT");
      return calculateExactSplits(amount, participantIds, validatedSplits);
    }

    case SplitMode.PERCENTAGE: {
      const validatedSplits = validateCustomSplitsExist(
        customSplits,
        "PERCENTAGE"
      );
      return calculatePercentageSplits(amount, participantIds, validatedSplits);
    }

    case SplitMode.SHARES: {
      const validatedSplits = validateCustomSplitsExist(customSplits, "SHARES");
      return calculateSharesSplits(amount, participantIds, validatedSplits);
    }

    default:
      throw new TRPCError({
        code: "BAD_REQUEST",
        message: `Unsupported split mode: ${splitMode}`,
      });
  }
};

export const createExpenseHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Api,
  log: Logger = trpcLogger
) => {
  try {
    await assertUsersInChat(db, input.chatId, [
      input.creatorId,
      input.payerId,
      ...input.participantIds,
      ...(input.customSplits?.map((s) => s.userId) || []),
    ]);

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

    const splits = calculateSplits(
      input.amount,
      input.splitMode,
      input.participantIds,
      input.customSplits
    );

    if (input.categoryId) {
      if (input.categoryId.startsWith("base:")) {
        if (!BASE_CATEGORIES.find((c) => c.id === input.categoryId)) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Unknown base category",
          });
        }
      } else {
        const uuid = input.categoryId.slice("chat:".length);
        const exists = await db.chatCategory.findFirst({
          where: { id: uuid, chatId: input.chatId },
          select: { id: true },
        });
        if (!exists) {
          throw new TRPCError({
            code: "BAD_REQUEST",
            message: "Unknown chat category",
          });
        }
      }
    }

    const expense = await db.$transaction(async (tx) => {
      const newExpense = await tx.expense.create({
        data: {
          id: input.id,
          chatId: input.chatId,
          creatorId: input.creatorId,
          payerId: input.payerId,
          description: input.description,
          amount: input.amount,
          date: input.date ?? new Date(),
          currency: currency,
          splitMode: input.splitMode,
          categoryId: input.categoryId ?? null,
          recurringTemplateId: input.recurringTemplateId ?? null,
          participants: {
            connect: input.participantIds.map((id) => ({ id })),
          },
        },
      });

      await tx.expenseShare.createMany({
        data: splits.map((split) => ({
          expenseId: newExpense.id,
          userId: split.userId,
          amount: split.amount,
        })),
      });

      return newExpense;
    });

    // Send notification if requested and teleBot is available
    if (input.sendNotification) {
      const notify = async () => {
        // Fetch creator, participant details, and chat type for notification
        const [payer, creator, participants, chatForNotification] =
          await Promise.all([
            db.user.findUnique({
              where: { id: input.payerId },
              select: { id: true, firstName: true, username: true },
            }),
            db.user.findUnique({
              where: { id: input.creatorId },
              select: { id: true, firstName: true, username: true },
            }),
            db.user.findMany({
              where: { id: { in: input.participantIds } },
              select: { id: true, firstName: true, username: true },
            }),
            db.chat.findUnique({
              where: { id: input.chatId },
              select: {
                type: true,
                threadId: true,
                timezone: true,
              },
            }),
          ]);

        if (creator && payer && participants.length > 0) {
          const participantsWithAmounts = splits.map((split) => {
            const participant = participants.find((p) => p.id === split.userId);
            if (!participant) {
              throw new Error(`Participant with ID ${split.userId} not found`);
            }
            return {
              userId: Number(participant.id),
              name: participant.firstName,
              username: participant.username || undefined,
              amount: split.amount,
            };
          });

          // Resolve category to emoji + title so the notification can
          // surface it alongside the expense. Base categories are
          // static; chat categories need one extra lookup.
          let categoryEmoji: string | undefined;
          let categoryTitle: string | undefined;
          if (input.categoryId?.startsWith("base:")) {
            const base = BASE_CATEGORIES.find((c) => c.id === input.categoryId);
            if (base) {
              categoryEmoji = base.emoji;
              categoryTitle = base.title;
            }
          } else if (input.categoryId?.startsWith("chat:")) {
            const uuid = input.categoryId.slice("chat:".length);
            const row = await db.chatCategory.findFirst({
              where: { id: uuid, chatId: input.chatId },
              select: { emoji: true, title: true },
            });
            if (row) {
              categoryEmoji = row.emoji;
              categoryTitle = row.title;
            }
          }

          // Send expense notification (handler gates on chat.notifyOnExpense)
          const messageId = await sendExpenseNotificationMessageHandler(
            {
              chatId: Number(input.chatId),
              chatType: chatForNotification?.type ?? "group",
              expenseId: expense.id,
              payerId: Number(input.payerId),
              payerName: payer.firstName,
              creatorUserId: Number(creator.id),
              creatorName: creator.firstName,
              creatorUsername: creator.username || undefined,
              expenseDescription: input.description,
              totalAmount: input.amount,
              participants: participantsWithAmounts,
              currency: expense.currency,
              expenseDate: input.date ?? new Date(),
              chatTimezone: chatForNotification?.timezone,
              categoryEmoji,
              categoryTitle,
              threadId:
                input.threadId ??
                (chatForNotification?.threadId
                  ? Number(chatForNotification.threadId)
                  : undefined),
              force: false,
              recurringTemplateId: expense.recurringTemplateId ?? null,
            },
            db,
            teleBot
          );

          // Store the message ID in the expense record for future edits
          if (messageId) {
            await storeMessageId(
              () =>
                db.expense.update({
                  where: { id: expense.id },
                  data: { telegramMessageId: BigInt(messageId) },
                }),
              teleBot,
              Number(input.chatId),
              messageId
            );
          }
        }
      };
      afterReply(notify, log, "telegram.expenseNotification.failed");
    }

    return {
      ...expense,
      chatId: Number(expense.chatId),
      creatorId: Number(expense.creatorId),
      payerId: Number(expense.payerId),
      amount: Number(expense.amount),
      currency: expense.currency,
      categoryId: expense.categoryId ?? null,
    };
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error;
    }

    // Sent again, because the answer to the first time got lost.
    if (
      input.id &&
      !input.recurringTemplateId &&
      error instanceof Error &&
      "code" in error &&
      error.code === "P2002"
    ) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "This expense was already saved",
        cause: error,
      });
    }

    // Preserve the underlying error message so callers can branch on it.
    // The recurring-expense webhook in particular checks `/unique/i` to
    // turn Prisma P2002 into a `{skipped:"duplicate"}` 200 response —
    // that path needs the original Prisma message to survive this catch.
    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message:
        error instanceof Error ? error.message : "Failed to create expense",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "POST",
      path: "/expense",
      contentTypes: ["application/json"],
      tags: ["expense"],
      summary: "Create a new expense",
      description:
        "Create an expense with automatic split calculation based on split mode",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return createExpenseHandler(input, ctx.db, ctx.teleBot, ctx.log);
  });
