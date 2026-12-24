import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertChatAccess } from "../../middleware/chatScope.js";
import {
  fetchGroupMembers,
  type FetchGroupMembers,
  type TelegramGroupMembers,
} from "../../utils/telegramMembers.js";

const inputSchema = z.object({ chatId: z.number() });

const outputSchema = z.array(
  z.object({
    id: z.string(),
    firstName: z.string(),
    lastName: z.string().nullable(),
    username: z.string().nullable(),
  })
);

/** Who is in the Telegram group but not in the chat here. */
export const readMissingPeople = async (
  chatId: number,
  db: Db,
  fetchMembers: FetchGroupMembers = fetchGroupMembers
): Promise<TelegramGroupMembers> => {
  // Private chats have positive ids and belong to one person.
  if (chatId >= 0) return { people: [], migratedFromChatId: null };

  const [group, chat] = await Promise.all([
    fetchMembers(chatId, db).catch((cause: unknown) => {
      throw new TRPCError({
        code: "SERVICE_UNAVAILABLE",
        message: "Could not get the list of people from Telegram",
        cause,
      });
    }),
    db.chat.findUnique({
      where: { id: chatId },
      select: { members: { select: { id: true } } },
    }),
  ]);
  if (!chat) {
    throw new TRPCError({ code: "NOT_FOUND", message: "Chat not found" });
  }
  const stored = new Set(chat.members.map(({ id }) => Number(id)));
  return {
    ...group,
    people: group.people.filter(({ id }) => !stored.has(id)),
  };
};

export const listAddableMembersHandler = async (
  input: z.infer<typeof inputSchema>,
  db: Db,
  fetchMembers?: FetchGroupMembers
): Promise<z.infer<typeof outputSchema>> => {
  const { people } = await readMissingPeople(input.chatId, db, fetchMembers);
  return people
    .map((person) => ({ ...person, id: String(person.id) }))
    .sort((a, b) => a.firstName.localeCompare(b.firstName));
};

export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .query(async ({ input, ctx }) => {
    await assertChatAccess(ctx.session, ctx.db, input.chatId);
    return listAddableMembersHandler(input, ctx.db);
  });
