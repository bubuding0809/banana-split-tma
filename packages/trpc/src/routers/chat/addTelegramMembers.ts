import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Logger } from "@repo/logger";
import { Db, protectedProcedure, trpcLogger } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import {
  MAX_GROUP_SIZE,
  type FetchGroupMembers,
  type TelegramPerson,
} from "../../utils/telegramMembers.js";
import { createUserHandler } from "../user/createUser.js";
import { readMissingPeople } from "./listAddableMembers.js";

const inputSchema = z.object({
  chatId: z.number(),
  userIds: z.array(z.number()).min(1).max(MAX_GROUP_SIZE),
});

const outputSchema = z.object({ added: z.number() });

/** Saves people who never opened the bot, then puts everybody in the chat. */
export const connectPeople = async (
  chatId: number,
  people: TelegramPerson[],
  db: Db,
  log: Logger = trpcLogger
): Promise<number> => {
  if (people.length === 0) return 0;
  const ids = people.map(({ id }) => BigInt(id));
  const known = new Set(
    (
      await db.user.findMany({
        where: { id: { in: ids } },
        select: { id: true },
      })
    ).map(({ id }) => Number(id))
  );
  for (const person of people) {
    if (known.has(person.id)) continue;
    try {
      await createUserHandler(
        {
          userId: BigInt(person.id),
          firstName: person.firstName,
          lastName: person.lastName,
          userName: person.username,
          botCanMessage: false,
        },
        db,
        log
      );
    } catch (error) {
      // They opened the bot themselves just now.
      if (!(error instanceof TRPCError && error.code === "CONFLICT"))
        throw error;
    }
  }
  await db.chat.update({
    where: { id: chatId },
    data: { members: { connect: ids.map((id) => ({ id })) } },
  });
  return people.length;
};

export const addTelegramMembersHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  log?: Logger,
  fetchMembers?: FetchGroupMembers
): Promise<z.infer<typeof outputSchema>> => {
  const { people } = await readMissingPeople(input.chatId, db, fetchMembers);
  // Only people Telegram lists can be added, whatever ids the caller sends.
  const wanted = new Set(input.userIds);
  const picked = people.filter(({ id }) => wanted.has(id));
  return { added: await connectPeople(input.chatId, picked, db, log) };
};

export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .mutation(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return addTelegramMembersHandler(input, ctx.db, ctx.log);
  });
