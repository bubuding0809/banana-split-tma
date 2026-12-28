import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { type Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import {
  buildUserBalanceMap,
  computeChatPairwiseBalances,
} from "../../utils/chatBalances.js";
import {
  debtsIn,
  has,
  planCombine,
  type Ledger,
  type Move,
} from "../../utils/combineDebts.js";
import {
  FINANCIAL_THRESHOLDS,
  formatCurrencyWithCode,
  sumAmounts,
  toNumber,
} from "../../utils/financial.js";
import { escapeMarkdown, mentionMarkdown } from "../../utils/telegram.js";
import { legFor } from "../../utils/transferLegs.js";
import {
  displayName,
  loadBalanceChats,
} from "../expenseShare/getMyBalancesAcrossChats.js";
import {
  countUses,
  RECENT_MS,
} from "../expenseShare/getEligibleTransferTargets.js";

const inputSchema = z.object({
  /** Only the debts with this person. */
  counterpartyUserId: z.number().optional(),
});

const moveSchema = z.object({
  fromUserId: z.number(),
  toUserId: z.number(),
  amount: z.number(),
  currency: z.string(),
  sourceChatId: z.number(),
  targetChatId: z.number(),
});

const debtSchema = z.object({
  userId: z.number(),
  name: z.string(),
  chatId: z.number(),
  chatTitle: z.string(),
  currency: z.string(),
  /** Negative when the caller owes it. */
  net: z.number(),
});
type Debt = z.infer<typeof debtSchema>;

const planSchema = z.object({
  /** What to send back to `combineDebts`. Empty when nothing gets better. */
  moves: z.array(moveSchema),
  /** Which debts become which. */
  parts: z.array(
    z.object({ before: z.array(debtSchema), after: z.array(debtSchema) })
  ),
});

/** What is open in each of the caller's groups, with a ledger per currency. */
async function loadLedgers(callerId: number, db: Db) {
  const loaded = await loadBalanceChats(db, {
    members: { some: { id: BigInt(callerId) } },
  });
  const usesOf = await countUses(
    db,
    BigInt(callerId),
    loaded.chats.map(({ id }) => id),
    new Date(Date.now() - RECENT_MS)
  );
  const all = loaded.chats.map((chat) => {
    const chatId = Number(chat.id);
    const shares = loaded.sharesByChat.get(chatId) ?? [];
    const settlements = loaded.settlementsByChat.get(chatId) ?? [];
    const transfers = loaded.transfersByChat.get(chatId) ?? [];
    return { chat, chatId, shares, settlements, transfers };
  });
  const currencies = new Set(
    all.flatMap(({ chatId, shares, settlements, transfers }) => [
      ...shares.map((share) => share.expense.currency),
      ...settlements.map(({ currency }) => currency),
      ...transfers.flatMap((t) => legFor(t, chatId)?.currency ?? []),
    ])
  );

  const ledgers = all.flatMap(
    ({ chat, chatId, shares, settlements, transfers }) =>
      [...currencies].map((currency): Ledger => {
        const memberIds = chat.members.map(({ id }) => Number(id));
        const rows = [
          memberIds,
          shares.filter((share) => share.expense.currency === currency),
          settlements.filter((payment) => payment.currency === currency),
          transfers.filter((t) => legFor(t, chatId)?.currency === currency),
          chatId,
        ] as const;
        const simplified = chat.debtSimplificationEnabled;
        return {
          chatId,
          currency,
          simplified,
          members: new Set(memberIds),
          balances: simplified ? buildUserBalanceMap(...rows) : new Map(),
          debts: simplified
            ? []
            : computeChatPairwiseBalances(...rows).map((debt) => ({
                fromUserId: debt.debtorId,
                toUserId: debt.creditorId,
                amount: debt.amount,
              })),
          uses: usesOf(chat.id),
        };
      })
  );
  const titles = new Map(all.map(({ chat, chatId }) => [chatId, chat.title]));
  return { ledgers, titles };
}

export async function getCombinePlanHandler(
  {
    callerId,
    counterpartyUserId,
  }: z.infer<typeof inputSchema> & { callerId: number },
  db: Db
): Promise<z.infer<typeof planSchema>> {
  const { ledgers, titles } = await loadLedgers(callerId, db);
  const plan = planCombine(callerId, ledgers, counterpartyUserId);
  if (plan.moves.length === 0) return { moves: [], parts: [] };

  const mine = (from: Ledger[]): Debt[] =>
    from.flatMap((ledger) =>
      debtsIn(ledger)
        .filter((debt) => has(debt, callerId))
        .map(({ fromUserId, toUserId, amount }) => ({
          userId: fromUserId === callerId ? toUserId : fromUserId,
          name: "",
          chatId: ledger.chatId,
          chatTitle: titles.get(ledger.chatId) ?? "",
          currency: ledger.currency,
          net: fromUserId === callerId ? -amount : amount,
        }))
    );
  const same = (a: Debt) => (b: Debt) =>
    a.userId === b.userId &&
    a.chatId === b.chatId &&
    a.currency === b.currency &&
    Math.abs(a.net - b.net) <= FINANCIAL_THRESHOLDS.DISPLAY;
  const [now, later] = [mine(ledgers), mine(plan.after)];
  const before = now.filter((debt) => !later.some(same(debt)));
  const after = later.filter((debt) => !now.some(same(debt)));

  const users = await db.user.findMany({
    where: {
      id: { in: [...before, ...after].map(({ userId }) => BigInt(userId)) },
    },
    select: { id: true, firstName: true, lastName: true },
  });
  for (const debt of [...before, ...after]) {
    const user = users.find(({ id }) => Number(id) === debt.userId);
    debt.name = user ? displayName(user.firstName, user.lastName) : "Unknown";
  }

  // One part per person. Where a group simplified, a debt can go to someone
  // else, and those people stay together.
  const parts = new Map<string, { before: Debt[]; after: Debt[] }>();
  const net = (debts: Debt[]) =>
    toNumber(sumAmounts(debts.map((debt) => debt.net)));
  for (const debt of [...before, ...after]) {
    const { userId, currency } = debt;
    const theirs = (all: Debt[]) =>
      all.filter((d) => d.userId === userId && d.currency === currency);
    const alone =
      Math.abs(net(theirs(before)) - net(theirs(after))) <=
      2 * FINANCIAL_THRESHOLDS.DISPLAY;
    const key = `${currency}-${alone ? userId : ""}`;
    const part = parts.get(key) ?? { before: [], after: [] };
    parts.set(key, part);
    (before.includes(debt) ? part.before : part.after).push(debt);
  }
  return { moves: plan.moves, parts: [...parts.values()] };
}

const keyOf = (move: Move) =>
  [
    move.fromUserId,
    move.toUserId,
    move.amount.toFixed(2),
    move.currency,
    move.sourceChatId,
    move.targetChatId,
  ].join();

export async function combineDebtsHandler(
  input: z.infer<typeof inputSchema> & { callerId: number; moves: Move[] },
  db: Db
): Promise<Move[]> {
  return db.$transaction(async (tx) => {
    // The same locks as for a single transfer, always in the same order.
    const chatIds = new Set(
      input.moves.flatMap((move) => [move.sourceChatId, move.targetChatId])
    );
    for (const chatId of [...chatIds].sort((a, b) => a - b)) {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BigInt(chatId)})`;
    }
    // Only what the person saw, and only while it is still right.
    const { moves } = await getCombinePlanHandler(input, tx as unknown as Db);
    if (
      moves.length === 0 ||
      moves.map(keyOf).join(";") !== input.moves.map(keyOf).join(";")
    ) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "The balances just changed. Have another look.",
      });
    }
    await tx.debtTransfer.createMany({
      data: moves.map((move) => ({
        creatorId: BigInt(input.callerId),
        debtorId: BigInt(move.fromUserId),
        creditorId: BigInt(move.toUserId),
        sourceAmount: move.amount,
        sourceCurrency: move.currency,
        targetAmount: move.amount,
        targetCurrency: move.currency,
        sourceChatId: BigInt(move.sourceChatId),
        targetChatId: BigInt(move.targetChatId),
      })),
    });
    return moves;
  });
}

/** One message per group, however many debts went in or out. */
export function combineNotices(
  moves: Move[],
  nameOf: (userId: number) => string,
  titleOf: (chatId: number) => string
) {
  const lines = new Map<number, string[]>();
  for (const move of moves) {
    const amount = escapeMarkdown(
      formatCurrencyWithCode(move.amount, move.currency),
      2
    );
    const people = [move.fromUserId, move.toUserId]
      .map((id) => mentionMarkdown(id, nameOf(id), 2))
      .join(" → ");
    const add = (chatId: number, way: string, other: number) =>
      lines.set(chatId, [
        ...(lines.get(chatId) ?? []),
        `${people}: *${amount}* ${way} *${escapeMarkdown(titleOf(other), 2)}*`,
      ]);
    add(move.sourceChatId, "moved to", move.targetChatId);
    add(move.targetChatId, "moved from", move.sourceChatId);
  }
  return [...lines].map(([chatId, all]) => ({
    chatId,
    message: ["🍌 *Debts combined*", ...all].join("\n"),
  }));
}

const callerOf = (session: { user?: { id: number | bigint } | null }) => {
  if (!session.user) {
    throw new TRPCError({
      code: "UNAUTHORIZED",
      message: "User not authenticated",
    });
  }
  return Number(session.user.id);
};

export const getCombinePlan = protectedProcedure
  .input(inputSchema)
  .output(planSchema)
  .query(async ({ ctx, input }) => {
    assertNotChatScoped(ctx.session);
    return getCombinePlanHandler(
      { ...input, callerId: callerOf(ctx.session) },
      ctx.db
    );
  });

export const combineDebts = protectedProcedure
  .input(inputSchema.extend({ moves: z.array(moveSchema).min(1).max(100) }))
  .output(z.object({ moved: z.number() }))
  .mutation(async ({ ctx, input }) => {
    assertNotChatScoped(ctx.session);
    const moves = await combineDebtsHandler(
      { ...input, callerId: callerOf(ctx.session) },
      ctx.db
    );

    // Best effort: the debts are moved, also when a message does not arrive.
    try {
      const ids = (pick: (move: Move) => number[]) =>
        [...new Set(moves.flatMap(pick))].map(BigInt);
      const [users, chats] = await Promise.all([
        ctx.db.user.findMany({
          where: { id: { in: ids((m) => [m.fromUserId, m.toUserId]) } },
          select: { id: true, firstName: true },
        }),
        ctx.db.chat.findMany({
          where: { id: { in: ids((m) => [m.sourceChatId, m.targetChatId]) } },
          select: {
            id: true,
            title: true,
            threadId: true,
            notifyOnTransfer: true,
          },
        }),
      ]);
      const chatOf = (chatId: number) =>
        chats.find(({ id }) => Number(id) === chatId);
      const notices = combineNotices(
        moves,
        (userId) =>
          users.find(({ id }) => Number(id) === userId)?.firstName ??
          `User ${userId}`,
        (chatId) => chatOf(chatId)?.title ?? "another group"
      );
      const sent = await Promise.allSettled(
        notices.map(async ({ chatId, message }) => {
          const chat = chatOf(chatId);
          if (!chat?.notifyOnTransfer) return;
          await ctx.teleBot.sendMessage(chatId, message, {
            parse_mode: "MarkdownV2",
            message_thread_id: chat.threadId
              ? Number(chat.threadId)
              : undefined,
          });
        })
      );
      for (const result of sent) {
        if (result.status === "rejected") {
          ctx.log.error(
            { err: result.reason },
            "debtTransfer.combine.notice.failed"
          );
        }
      }
    } catch (error) {
      ctx.log.error({ err: error }, "debtTransfer.combine.notices.failed");
    }
    return { moved: moves.length };
  });
