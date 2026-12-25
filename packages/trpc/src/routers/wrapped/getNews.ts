import { z } from "zod";
import { type Db, protectedProcedure } from "../../trpc.js";
import { listConnectedAppsHandler } from "../connectedApp/list.js";
import { viewerId } from "./session.js";

/** What came out in 2026 and can be tried. New ones each year. */
const ideaSchema = z.enum(["spending", "recurring", "claude"]);

const outputSchema = z.object({
  /** Where to try things: the chat they last logged in. */
  chatId: z.number(),
  ideas: z.array(ideaSchema),
});

/** New features this person has not used yet. */
export async function getNewsHandler(
  callerId: number,
  db: Db
): Promise<z.infer<typeof outputSchema>> {
  const id = BigInt(callerId);
  const [snapshots, recurring, connected, last] = await Promise.all([
    db.expenseSnapshot.count({ where: { creatorId: id } }),
    db.recurringExpenseTemplate.count({ where: { creatorId: id } }),
    listConnectedAppsHandler(db, callerId),
    db.expense.findFirst({
      where: { creatorId: id, chat: { members: { some: { id } } } },
      orderBy: { createdAt: "desc" },
      select: { chatId: true },
    }),
  ]);

  const isNew: Record<z.infer<typeof ideaSchema>, boolean> = {
    spending: !snapshots,
    recurring: !recurring,
    claude: !!connected.connectUrl && !connected.apps.length,
  };
  return {
    chatId: Number(last?.chatId ?? callerId),
    ideas: ideaSchema.options.filter((idea) => isNew[idea]),
  };
}

export default protectedProcedure
  .output(outputSchema)
  .query(({ ctx }) => getNewsHandler(viewerId(ctx.session), ctx.db));
