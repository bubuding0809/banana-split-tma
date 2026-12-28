import { createHash } from "node:crypto";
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
  touchedBalances,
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
import { coveredIn } from "../../utils/steadySimplify.js";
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
  /** Stands for exactly this plan. An agent sends it back instead of moves. */
  planId: z.string().nullable(),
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
  // Always in the same order, so that a second look makes the same choices.
  const chats = [...loaded.chats].sort((a, b) => Number(a.id) - Number(b.id));
  const all = chats.map((chat) => {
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
      [...currencies].sort().map((currency): Ledger => {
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
          covered:
            simplified && loaded.steady
              ? coveredIn(rows[1], rows[3], chatId)
              : undefined,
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

/** Who it is for, and a hash of all that the plan shows. */
const planIdOf = (
  moves: Move[],
  parts: { before: Debt[]; after: Debt[] }[],
  counterpartyUserId?: number
) => {
  const debts = (all: Debt[]) =>
    all.map((d) => [d.userId, d.chatId, d.currency, d.net.toFixed(2)]);
  const shown = [
    moves.map(keyOf),
    parts.map(({ before, after }) => [debts(before), debts(after)]),
  ];
  const hash = createHash("sha256").update(JSON.stringify(shown)).digest("hex");
  return `${counterpartyUserId ?? "all"}-${hash.slice(0, 16)}`;
};

const changedError = () =>
  new TRPCError({
    code: "CONFLICT",
    message: "The balances just changed. Have another look.",
  });

export async function getCombinePlanHandler(
  {
    callerId,
    counterpartyUserId,
  }: z.infer<typeof inputSchema> & { callerId: number },
  db: Db
): Promise<z.infer<typeof planSchema>> {
  const { ledgers, titles } = await loadLedgers(callerId, db);
  const plan = planCombine(callerId, ledgers, counterpartyUserId);
  if (plan.moves.length === 0) return { planId: null, moves: [], parts: [] };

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
  const shown = { moves: plan.moves, parts: [...parts.values()] };
  return {
    planId: planIdOf(shown.moves, shown.parts, counterpartyUserId),
    ...shown,
  };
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

type Tx = Parameters<Parameters<Db["$transaction"]>[0]>[0];

/** The same locks as for a single transfer, always in the same order. */
async function lockChats(tx: Tx, moves: Move[]) {
  const chatIds = new Set(
    moves.flatMap((move) => [move.sourceChatId, move.targetChatId])
  );
  for (const chatId of [...chatIds].sort((a, b) => a - b)) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(${BigInt(chatId)})`;
  }
}

export async function combineDebtsHandler(
  input: z.infer<typeof inputSchema> & {
    callerId: number;
    moves: Move[];
    planId?: string;
  },
  db: Db
): Promise<{ batchId: string; moves: Move[] }> {
  return db.$transaction(async (tx) => {
    await lockChats(tx, input.moves);
    // Only what the person saw, and only while it is still right.
    const { planId, moves } = await getCombinePlanHandler(
      input,
      tx as unknown as Db
    );
    if (
      moves.length === 0 ||
      (input.planId && input.planId !== planId) ||
      moves.map(keyOf).join(";") !== input.moves.map(keyOf).join(";")
    ) {
      throw changedError();
    }
    const { id: batchId } = await tx.debtTransferBatch.create({
      data: {
        creatorId: BigInt(input.callerId),
        transferCount: moves.length,
        balances: "",
      },
    });
    await tx.debtTransfer.createMany({
      data: moves.map((move) => ({
        batchId,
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
    const { ledgers } = await loadLedgers(input.callerId, tx as unknown as Db);
    await tx.debtTransferBatch.update({
      where: { id: batchId },
      data: { balances: touchedBalances(ledgers, moves) },
    });
    return { batchId, moves };
  });
}

/** The same for an agent, that only has the id of the plan it showed. */
export async function combinePlanHandler(
  { callerId, planId }: { callerId: number; planId: string },
  db: Db
) {
  const [who] = planId.split("-");
  const counterpartyUserId = who === "all" ? undefined : Number(who);
  const plan = await getCombinePlanHandler(
    { callerId, counterpartyUserId },
    db
  );
  if (plan.planId !== planId) throw changedError();
  return combineDebtsHandler(
    { callerId, counterpartyUserId, moves: plan.moves, planId },
    db
  );
}

/** What someone combined, and whether nothing changed there since. */
async function loadBatch(callerId: number, batchId: string, db: Db) {
  const batch = await db.debtTransferBatch.findFirst({
    where: { id: batchId, creatorId: BigInt(callerId) },
    include: { transfers: { orderBy: { id: "asc" } } },
  });
  if (!batch) return null;
  const moves = batch.transfers.map(
    (transfer): Move => ({
      fromUserId: Number(transfer.debtorId),
      toUserId: Number(transfer.creditorId),
      amount: Number(transfer.sourceAmount),
      currency: transfer.sourceCurrency,
      sourceChatId: Number(transfer.sourceChatId),
      targetChatId: Number(transfer.targetChatId),
    })
  );
  const { ledgers } = await loadLedgers(callerId, db);
  const canUndo =
    moves.length === batch.transferCount &&
    touchedBalances(ledgers, moves) === batch.balances;
  return { batch, moves, canUndo };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Without an id: the last one, for a day. */
export async function getCombinedHandler(
  { callerId, batchId }: { callerId: number; batchId?: string },
  db: Db
) {
  const id =
    batchId ??
    (
      await db.debtTransferBatch.findFirst({
        where: {
          creatorId: BigInt(callerId),
          createdAt: { gte: new Date(Date.now() - DAY_MS) },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      })
    )?.id;
  const loaded = id ? await loadBatch(callerId, id, db) : null;
  return (
    loaded && {
      batchId: loaded.batch.id,
      count: loaded.batch.transferCount,
      canUndo: loaded.canUndo,
    }
  );
}

const messagesSchema = z.array(
  z.object({ chatId: z.number(), messageId: z.number() })
);

export async function undoCombineHandler(
  { callerId, batchId }: { callerId: number; batchId: string },
  db: Db
) {
  return db.$transaction(async (tx) => {
    const reader = tx as unknown as Db;
    const seen = await loadBatch(callerId, batchId, reader);
    // Again behind the locks: another one can have come first.
    if (seen) await lockChats(tx, seen.moves);
    const loaded = seen && (await loadBatch(callerId, batchId, reader));
    if (!loaded) {
      throw new TRPCError({
        code: "NOT_FOUND",
        message: "This was undone already.",
      });
    }
    if (!loaded.canUndo) {
      throw new TRPCError({
        code: "CONFLICT",
        message: "The balances changed since, so this can't be undone at once.",
      });
    }
    await tx.debtTransfer.deleteMany({ where: { batchId } });
    await tx.debtTransferBatch.delete({ where: { id: batchId } });
    const messages = messagesSchema.safeParse(loaded.batch.messages);
    return { moves: loaded.moves, messages: messages.data ?? [] };
  });
}

/** One message per group, however many debts went in or out. */
export function combineNotices(
  moves: Move[],
  nameOf: (userId: number) => string,
  titleOf: (chatId: number) => string,
  undone = false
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
    message: [
      undone ? "↩️ *Combined debts undone*" : "🍌 *Debts combined*",
      ...all.map((line) => (undone ? `~${line}~` : line)),
    ].join("\n"),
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

/** What the notices need: who, and in which groups. */
async function loadNotices(moves: Move[], db: Db, undone = false) {
  const ids = (pick: (move: Move) => number[]) =>
    [...new Set(moves.flatMap(pick))].map(BigInt);
  const [users, chats] = await Promise.all([
    db.user.findMany({
      where: { id: { in: ids((m) => [m.fromUserId, m.toUserId]) } },
      select: { id: true, firstName: true },
    }),
    db.chat.findMany({
      where: { id: { in: ids((m) => [m.sourceChatId, m.targetChatId]) } },
      select: { id: true, title: true, threadId: true, notifyOnTransfer: true },
    }),
  ]);
  const chatOf = (chatId: number) =>
    chats.find(({ id }) => Number(id) === chatId);
  return combineNotices(
    moves,
    (userId) =>
      users.find(({ id }) => Number(id) === userId)?.firstName ??
      `User ${userId}`,
    (chatId) => chatOf(chatId)?.title ?? "another group",
    undone
  ).map((notice) => ({ ...notice, chat: chatOf(notice.chatId) }));
}

export const combineDebts = protectedProcedure
  .input(
    z.union([
      inputSchema.extend({ moves: z.array(moveSchema).min(1).max(100) }),
      z.object({
        planId: z
          .string()
          .regex(/^(all|\d+)-[0-9a-f]{16}$/, "This is not the id of a plan."),
      }),
    ])
  )
  .output(z.object({ batchId: z.string(), count: z.number() }))
  .mutation(async ({ ctx, input }) => {
    assertNotChatScoped(ctx.session);
    const callerId = callerOf(ctx.session);
    const { batchId, moves } =
      "planId" in input
        ? await combinePlanHandler({ ...input, callerId }, ctx.db)
        : await combineDebtsHandler({ ...input, callerId }, ctx.db);

    // Best effort: the debts are moved, also when a message does not arrive.
    try {
      const notices = await loadNotices(moves, ctx.db);
      const messages: z.infer<typeof messagesSchema> = [];
      await Promise.all(
        notices.map(async ({ chatId, message, chat }) => {
          if (!chat?.notifyOnTransfer) return;
          try {
            const sent = await ctx.teleBot.sendMessage(chatId, message, {
              parse_mode: "MarkdownV2",
              message_thread_id: chat.threadId
                ? Number(chat.threadId)
                : undefined,
            });
            messages.push({ chatId, messageId: sent.message_id });
          } catch (error) {
            ctx.log.error({ err: error }, "debtTransfer.combine.notice.failed");
          }
        })
      );
      // Not when it is undone already.
      await ctx.db.debtTransferBatch.updateMany({
        where: { id: batchId },
        data: { messages },
      });
    } catch (error) {
      ctx.log.error({ err: error }, "debtTransfer.combine.notices.failed");
    }
    return { batchId, count: moves.length };
  });

export const getCombined = protectedProcedure
  .input(z.object({ batchId: z.string().optional() }))
  .output(
    z
      .object({
        batchId: z.string(),
        count: z.number(),
        canUndo: z.boolean(),
      })
      .nullable()
  )
  .query(async ({ ctx, input }) => {
    assertNotChatScoped(ctx.session);
    return getCombinedHandler(
      { ...input, callerId: callerOf(ctx.session) },
      ctx.db
    );
  });

export const undoCombine = protectedProcedure
  .input(z.object({ batchId: z.string() }))
  .output(z.object({ undone: z.number() }))
  .mutation(async ({ ctx, input }) => {
    assertNotChatScoped(ctx.session);
    const { moves, messages } = await undoCombineHandler(
      { ...input, callerId: callerOf(ctx.session) },
      ctx.db
    );

    // The groups read it in the message that they have. No second one.
    try {
      const notices = await loadNotices(moves, ctx.db, true);
      await Promise.all(
        messages.map(async ({ chatId, messageId }) => {
          const notice = notices.find((other) => other.chatId === chatId);
          if (!notice) return;
          try {
            await ctx.teleBot.editMessageText(
              chatId,
              messageId,
              notice.message,
              { parse_mode: "MarkdownV2" }
            );
          } catch (error) {
            ctx.log.error({ err: error }, "debtTransfer.undo.notice.failed");
          }
        })
      );
    } catch (error) {
      ctx.log.error({ err: error }, "debtTransfer.undo.notices.failed");
    }
    return { undone: moves.length };
  });
