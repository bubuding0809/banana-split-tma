import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { ChatType } from "@dko/database";
import { assertInTelegramGroup } from "../../middleware/telegramMembership.js";
import { hasMemberHandler } from "./hasMember.js";

export const inputSchema = z.object({
  chatId: z.number().transform((val) => BigInt(val)),
  userId: z.number().transform((val) => BigInt(val)),
});

export const outputSchema = z.object({
  id: z.preprocess((arg) => String(arg), z.string()),
  title: z.string(),
  photo: z.string(),
  type: z.nativeEnum(ChatType),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const addMemberHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
) => {
  try {
    // Check if chat exists
    const chat = await db.chat.findUnique({
      where: { id: input.chatId },
      include: { members: true },
    });
    if (!chat) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: `Chat with ID ${input.chatId} not found`,
      });
    }

    // Check if user exists
    const user = await db.user.findUnique({ where: { id: input.userId } });
    if (!user) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: `User with ID ${input.userId} not found`,
      });
    }

    // Check if user is already a member
    const isAlreadyMember = chat.members.some(
      (member) => member.id === input.userId
    );
    if (isAlreadyMember) {
      throw new TRPCError({
        code: "CONFLICT",
        message: `User ${input.userId} is already a member of chat ${input.chatId}`,
      });
    }

    // Add member to chat
    return db.chat.update({
      where: { id: input.chatId },
      data: { members: { connect: { id: input.userId } } },
    });
  } catch (error) {
    if (error instanceof TRPCError) {
      throw error;
    }

    throw new TRPCError({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to add member to chat",
      cause: error,
    });
  }
};

export default protectedProcedure
  .meta({
    openapi: {
      method: "PUT",
      path: "/chat/{chatId}/members/{userId}",
      contentTypes: ["application/json"],
      tags: ["chat"],
      summary: "Add member to chat",
      description: "Add a user as a member to the specified chat",
    },
  })
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    // No assertChatAccess: people add themselves to a group they are in on
    // Telegram but not stored in yet. Telegram confirms that below.

    if (ctx.session.authType === "superadmin") {
      return addMemberHandler(input, ctx.db);
    }

    if (ctx.session.authType === "chat-api-key") {
      if (ctx.session.chatId !== input.chatId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "This API key does not have access to the requested chat",
        });
      }
    } else {
      // "telegram" or "user-api-key"
      if (
        !ctx.session.user ||
        Number(ctx.session.user.id) !== Number(input.userId)
      ) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You can only add yourself to a chat",
        });
      }
      // Somebody already stored gets the handler's CONFLICT, as before.
      const isStored = await hasMemberHandler(
        { chatId: Number(input.chatId), userId: Number(input.userId) },
        ctx.db
      );
      if (!isStored) {
        await assertInTelegramGroup(ctx.teleBot, input.chatId, input.userId);
      }
    }

    return addMemberHandler(input, ctx.db);
  });
