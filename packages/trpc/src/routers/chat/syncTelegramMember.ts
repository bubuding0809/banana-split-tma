import { z } from "zod";
import type { Api } from "grammy";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { RecurringStatus } from "@dko/database";
import { Db, serverProcedure } from "../../trpc.js";
import { assertInTelegramGroup } from "../../middleware/telegramMembership.js";
import { connectPeople } from "./addTelegramMembers.js";
import { removeMemberHandler } from "./removeMember.js";

const inputSchema = z.object({
  chatId: z.number(),
  person: z.object({
    id: z.number(),
    firstName: z.string(),
    lastName: z.string().nullable(),
    username: z.string().nullable(),
  }),
});

const outputSchema = z.enum([
  "unknown_group",
  "unchanged",
  "added",
  "removed",
  "kept_balance",
  "kept_recurring",
]);

/**
 * Follows one person who joined, left or was kicked. Telegram is asked where
 * they are now, because its messages can arrive late or out of order.
 */
export const syncTelegramMemberHandler = async (
  { chatId, person }: z.infer<typeof inputSchema>,
  db: Db,
  teleBot: Pick<Api, "getChatMember">,
  log?: Logger
): Promise<z.infer<typeof outputSchema>> => {
  const chat = await db.chat.findUnique({
    where: { id: chatId },
    select: { members: { where: { id: person.id }, select: { id: true } } },
  });
  if (!chat) return "unknown_group";
  const isStored = chat.members.length > 0;

  let isIn = true;
  try {
    await assertInTelegramGroup(teleBot, chatId, person.id);
  } catch (error) {
    // Only when Telegram says they left or were kicked. A refusal with a cause
    // is an error, such as "chat not found", and says nothing about them.
    if (
      !(error instanceof TRPCError && error.code === "FORBIDDEN") ||
      error.cause
    )
      throw error;
    isIn = false;
  }
  if (isIn === isStored) return "unchanged";

  if (isIn) {
    await connectPeople(chatId, [person], db, log);
    return "added";
  }

  // Still part of money to come, so taking them out would hide a debt.
  const recurring = await db.recurringExpenseTemplate.findFirst({
    where: {
      chatId,
      status: RecurringStatus.ACTIVE,
      OR: [{ participantIds: { has: person.id } }, { payerId: person.id }],
    },
    select: { id: true },
  });
  if (recurring) return "kept_recurring";
  try {
    await removeMemberHandler({ chatId, userId: person.id }, db);
  } catch (error) {
    if (error instanceof TRPCError && error.code === "BAD_REQUEST")
      return "kept_balance";
    throw error;
  }
  return "removed";
};

export default serverProcedure
  .input(inputSchema)
  .output(outputSchema)
  .mutation(({ input, ctx }) =>
    syncTelegramMemberHandler(input, ctx.db, ctx.teleBot, ctx.log)
  );
