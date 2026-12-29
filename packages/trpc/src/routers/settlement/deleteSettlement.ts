import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Prisma } from "@dko/database";
import type { Api } from "grammy";
import { type Logger } from "@repo/logger";
import { Db, protectedProcedure, trpcLogger } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { afterReply } from "../../utils/afterReply.js";

export const inputSchema = z.object({
  settlementId: z.string(),
});

export const outputSchema = z.object({
  success: z.boolean(),
  message: z.string(),
});

export const deleteSettlementHandler = async (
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
    const settlement = await db.settlement.findUnique({
      where: { id: input.settlementId },
      select: { chatId: true },
    });

    if (!settlement) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "Settlement not found",
      });
    }

    await assertChatAccess(session, db, settlement.chatId);

    // The deleted row has the latest message id. A message still on its way
    // finds the row gone and is removed by its sender.
    const { chatId, telegramMessageId } = await db.settlement.delete({
      where: {
        id: input.settlementId,
      },
    });

    // Can fail for expected reasons: already deleted, too old, no permission.
    if (telegramMessageId) {
      afterReply(
        () => teleBot.deleteMessage(Number(chatId), Number(telegramMessageId)),
        log.child({
          message_id: telegramMessageId.toString(),
          chat_id: chatId.toString(),
        }),
        "telegram.settlementNotification.delete.failed"
      );
    }

    return {
      success: true,
      message: "Settlement deleted successfully",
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
        message: "Settlement not found",
      });
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to delete settlement",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "DELETE",
      path: "/settlement/{settlementId}",
      tags: ["settlement"],
      summary: "Delete a settlement",
      description: "Delete a settlement by ID.",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    return deleteSettlementHandler(
      input,
      ctx.db,
      ctx.teleBot,
      ctx.session,
      ctx.log
    );
  });
