import type { Db } from "../../trpc.js";
import { fetchExchangeRates } from "../../utils/currencyApi.js";
import { toDecimal } from "../../utils/financial.js";
import { computeWraps } from "./computeWraps.js";
import { wrappedYear } from "./season.js";

export interface GenerateDeps {
  now: () => Date;
  fetchRates: () => Promise<Record<string, number>>;
}
const defaultDeps: GenerateDeps = {
  now: () => new Date(),
  fetchRates: async () => (await fetchExchangeRates("USD")).rates,
};

/**
 * Writes everybody's `YearWrap` row. Nobody sees theirs until it is released.
 * Can be run again: that replaces the numbers, and released ones stay released.
 */
export async function generateWraps(
  db: Db,
  deps: GenerateDeps = defaultDeps
): Promise<{ year: number; written: number }> {
  const now = deps.now();
  const year = wrappedYear(now);

  const [rates, users, chats, expenses, settlements, transfers, nudges] =
    await Promise.all([
      deps.fetchRates(),
      db.user.findMany({ select: { id: true, baseCurrency: true } }),
      db.chat.findMany({
        select: {
          id: true,
          title: true,
          type: true,
          timezone: true,
          chatCategories: { select: { id: true, emoji: true, title: true } },
        },
      }),
      db.expense.findMany({
        select: {
          chatId: true,
          date: true,
          createdAt: true,
          creatorId: true,
          payerId: true,
          description: true,
          currency: true,
          categoryId: true,
          recurringTemplateId: true,
          shares: { select: { userId: true, amount: true } },
        },
      }),
      db.settlement.findMany({
        select: {
          chatId: true,
          date: true,
          createdAt: true,
          senderId: true,
          receiverId: true,
          amount: true,
          currency: true,
        },
      }),
      db.debtTransfer.findMany({
        select: {
          createdAt: true,
          debtorId: true,
          creditorId: true,
          sourceChatId: true,
          targetChatId: true,
          sourceAmount: true,
          sourceCurrency: true,
          targetAmount: true,
          targetCurrency: true,
        },
      }),
      db.nudge.findMany({ select: { senderId: true, sentAt: true } }),
    ]);

  const wraps = computeWraps({
    year,
    now,
    rates,
    users: users.map((u) => ({ ...u, id: Number(u.id) })),
    chats: chats.map((c) => ({
      id: Number(c.id),
      title: c.title,
      isPrivate: c.type === "private",
      timezone: c.timezone,
      categories: c.chatCategories,
    })),
    expenses: expenses.map(({ recurringTemplateId, ...e }) => ({
      ...e,
      chatId: Number(e.chatId),
      creatorId: Number(e.creatorId),
      payerId: Number(e.payerId),
      isRecurring: recurringTemplateId !== null,
      shares: e.shares.map((s) => ({
        userId: Number(s.userId),
        amount: toDecimal(s.amount),
      })),
    })),
    settlements: settlements.map((s) => ({
      ...s,
      chatId: Number(s.chatId),
      senderId: Number(s.senderId),
      receiverId: Number(s.receiverId),
      amount: toDecimal(s.amount),
    })),
    transfers: transfers.map((t) => ({
      ...t,
      debtorId: Number(t.debtorId),
      creditorId: Number(t.creditorId),
      sourceAmount: toDecimal(t.sourceAmount),
      targetAmount: toDecimal(t.targetAmount),
    })),
    nudges: nudges.map((n) => ({ ...n, senderId: Number(n.senderId) })),
  });

  await db.$transaction(async (tx) => {
    const released = await tx.yearWrap.findMany({
      where: { year, releasedAt: { not: null } },
      select: { userId: true, releasedAt: true },
    });
    const releasedAt = new Map(released.map((r) => [r.userId, r.releasedAt]));
    await tx.yearWrap.deleteMany({ where: { year } });
    await tx.yearWrap.createMany({
      data: [...wraps].map(([id, stats]) => ({
        userId: BigInt(id),
        year,
        stats,
        generatedAt: now,
        releasedAt: releasedAt.get(BigInt(id)) ?? null,
      })),
    });
  });
  return { year, written: wraps.size };
}
