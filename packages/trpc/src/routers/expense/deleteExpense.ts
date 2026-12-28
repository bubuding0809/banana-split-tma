import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@dko/database";
import { type Logger } from "@repo/logger";
import { Db, protectedProcedure, trpcLogger } from "../../trpc.js";
import { deleteExpenseMessagesHandler } from "../telegram/deleteExpenseNotificationMessage.js";
import { afterReply } from "../../utils/afterReply.js";
import type { Api } from "grammy";
import { assertChatAccess } from "../../middleware/chatScope.js";

export const inputSchema = z.object({
  expenseId: z.string(),
});

export const outputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const deleteExpenseHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Api,
  session: {
    authType: "superadmin" | "chat-api-key" | "user-api-key" | "telegram";
    chatId: bigint | null;
  },
  log: Logger = trpcLogger
) => {
  try {
    const expense = await db.expense.findUnique({
      where: { id: input.expenseId },
      select: { chatId: true },
    });

    if (!expense) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Expense not found",
      });
    }

    await assertChatAccess(session, db, expense.chatId);

    // The deleted row has the latest message ids. A message still on its way
    // finds the row gone and is removed by its sender.
    const deleted = await db.expense.delete({
      where: {
        id: input.expenseId,
      },
    });

    afterReply(
      () =>
        deleteExpenseMessagesHandler(
          {
            chatId: Number(deleted.chatId),
            telegramMessageId: deleted.telegramMessageId,
            telegramUpdateBumpMessageIds: deleted.telegramUpdateBumpMessageIds,
          },
          teleBot,
          log
        ),
      log,
      "telegram.expenseMessage.delete.failed"
    );

    return {
      success: true,
      message: "Expense deleted successfully",
    };
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error;
    }

    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2025"
    ) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Expense not found",
      });
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to delete expense",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "DELETE",
      path: "/expense/{expenseId}",
      tags: ["expense"],
      summary: "Delete an expense",
      description: "Delete an expense by ID.",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    return deleteExpenseHandler(
      input,
      ctx.db,
      ctx.teleBot,
      ctx.session,
      ctx.log
    );
  });
