import { z } from "zod";
import { type Logger } from "@repo/logger";
import { Db, serverProcedure } from "../../trpc.js";
import type { FetchGroupMembers } from "../../utils/telegramMembers.js";
import { connectPeople } from "./addTelegramMembers.js";
import { readMissingPeople } from "./listAddableMembers.js";

const inputSchema = z.object({ chatId: z.number() });
const outputSchema = z.object({ added: z.number() });

/**
 * Fills a group that is new here. Groups that were here before are left alone:
 * their members decide who to add.
 */
export const addAllTelegramMembersHandler = async (
  { chatId }: z.infer<typeof inputSchema>,
  db: Db,
  log?: Logger,
  fetchMembers?: FetchGroupMembers
): Promise<z.infer<typeof outputSchema>> => {
  const { people, migratedFromChatId } = await readMissingPeople(
    chatId,
    db,
    fetchMembers
  );
  if (migratedFromChatId !== null) {
    // An upgraded group gets a new id, and can look new until it is moved.
    const known = await db.chat.findFirst({
      where: {
        OR: [
          { id: migratedFromChatId },
          { id: chatId, migratedFromChatId: { not: null } },
        ],
      },
      select: { id: true },
    });
    if (known) return { added: 0 };
  }
  return { added: await connectPeople(chatId, people, db, log) };
};

export default serverProcedure
  .input(inputSchema)
  .output(outputSchema)
  .mutation(({ input, ctx }) =>
    addAllTelegramMembersHandler(input, ctx.db, ctx.log)
  );
