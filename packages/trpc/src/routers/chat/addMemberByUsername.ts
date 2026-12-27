import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import { addMemberHandler } from "./addMember.js";

export const inputSchema = z.object({
  chatId: z.number(),
  username: z.string().min(1),
});

export const outputSchema = z.object({
  chatId: z.string(),
  userId: z.string(),
  username: z.string().nullable(),
  firstName: z.string(),
});

export const addMemberByUsernameHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db
): Promise<z.infer<typeof outputSchema>> => {
  const username = input.username.trim().replace(/^@/, "");
  if (!username) {
    throw new TRPCError({
      code: "BAD_REQUEST",
      message: "Username must not be empty",
    });
  }

  const matches = await db.user.findMany({
    where: { username: { equals: username, mode: "insensitive" } },
    select: { id: true, username: true, firstName: true },
    take: 2,
  });

  if (matches.length === 0) {
    throw new TRPCError({
      code: "NOT_FOUND",
      message: `No Banana Splitz user with username @${username}. Check the spelling. If it is right, they need to open the bot or mini app once.`,
    });
  }
  if (matches.length > 1) {
    throw new TRPCError({
      code: "CONFLICT",
      message: `More than one user matches @${username}. Add them from the group's settings in Banana Splitz instead.`,
    });
  }

  const user = matches[0]!;
  await addMemberHandler({ chatId: BigInt(input.chatId), userId: user.id }, db);

  return {
    chatId: String(input.chatId),
    userId: user.id.toString(),
    username: user.username,
    firstName: user.firstName,
  };
};

export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    // Unlike addMember (self-join), adding someone else requires existing
    // access to the chat: superadmin, a matching chat API key, or a member.
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return addMemberByUsernameHandler(input, ctx.db);
  });
