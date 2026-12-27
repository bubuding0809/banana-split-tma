import { z } from "zod";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import { TRPCError } from "@trpc/server";
import { toDecimal } from "../../utils/financial.js";
import {
  balancesIn,
  displayName,
  loadBalanceChats,
} from "./getMyBalancesAcrossChats.js";

const inputSchema = z.object({
  counterpartyUserId: z.number(),
  sourceChatId: z.number(),
  /** To get `now` and `after` too. */
  debt: z
    .object({
      amount: z.number().positive(),
      currency: z.string(),
      callerOwes: z.boolean(),
    })
    .optional(),
});

/** What the caller owes (negative) or is owed by each person in a group. */
const balancesSchema = z.array(
  z.object({
    userId: z.number(),
    name: z.string(),
    currency: z.string(),
    net: z.number(),
  })
);

const outputSchema = z.array(
  z.object({
    chatId: z.number(),
    chatTitle: z.string(),
    memberCount: z.number(),
    now: balancesSchema.optional(),
    /** With the debt moved here, simplified when the group does that. */
    after: balancesSchema.optional(),
  })
);

export async function getEligibleTransferTargetsHandler(
  input: z.infer<typeof inputSchema> & { callerId: number },
  db: Db
): Promise<z.infer<typeof outputSchema>> {
  // Groups where BOTH the caller and the counterparty are members, excluding
  // the source chat. Membership-only — the solvency check stays in
  // debtTransfer.createTransfer, which remains the source of truth.
  const chats = await db.chat.findMany({
    where: {
      AND: [
        { members: { some: { id: BigInt(input.callerId) } } },
        { members: { some: { id: BigInt(input.counterpartyUserId) } } },
      ],
      id: { not: BigInt(input.sourceChatId) },
    },
    select: { id: true, title: true, _count: { select: { members: true } } },
    orderBy: { title: "asc" },
  });

  const targets = chats.map((c) => ({
    chatId: Number(c.id),
    chatTitle: c.title,
    memberCount: c._count.members,
  }));
  const { debt, callerId, counterpartyUserId } = input;
  if (!debt || targets.length === 0) return targets;

  const loaded = await loadBalanceChats(db, {
    id: { in: chats.map(({ id }) => id) },
  });
  const byChat = (balances: ReturnType<typeof balancesIn>) =>
    new Map(balances.map((chat) => [chat.chatId, chat.counterparties]));
  const now = byChat(balancesIn(callerId, loaded));

  // The same sums again, as if the debt is in each of them.
  const amount = toDecimal(debt.amount);
  const [debtor, creditor] = debt.callerOwes
    ? [callerId, counterpartyUserId]
    : [counterpartyUserId, callerId];
  const transfersByChat = new Map(
    targets.map(({ chatId }) => [
      chatId,
      [
        ...(loaded.transfersByChat.get(chatId) ?? []),
        {
          sourceChatId: BigInt(input.sourceChatId),
          targetChatId: BigInt(chatId),
          debtorId: BigInt(debtor),
          creditorId: BigInt(creditor),
          sourceAmount: amount,
          sourceCurrency: debt.currency,
          targetAmount: amount,
          targetCurrency: debt.currency,
        },
      ],
    ])
  );
  const after = byChat(balancesIn(callerId, { ...loaded, transfersByChat }));

  const people = new Set(
    [...now.values(), ...after.values()].flat().map(({ userId }) => userId)
  );
  const users = await db.user.findMany({
    where: { id: { in: [...people].map(BigInt) } },
    select: { id: true, firstName: true, lastName: true },
  });
  const names = new Map(
    users.map((u) => [Number(u.id), displayName(u.firstName, u.lastName)])
  );
  const named = (rows: z.infer<typeof balancesSchema> = []) =>
    rows.map((row) => ({ ...row, name: names.get(row.userId) ?? "Someone" }));

  return targets.map((target) => ({
    ...target,
    now: named(now.get(target.chatId)),
    after: named(after.get(target.chatId)),
  }));
}

export default protectedProcedure
  .input(inputSchema)
  .output(outputSchema)
  .query(async ({ input, ctx }) => {
    assertNotChatScoped(ctx.session);
    if (!ctx.session.user) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "User not authenticated",
      });
    }
    return getEligibleTransferTargetsHandler(
      {
        callerId: Number(ctx.session.user.id),
        counterpartyUserId: input.counterpartyUserId,
        sourceChatId: input.sourceChatId,
        debt: input.debt,
      },
      ctx.db
    );
  });
