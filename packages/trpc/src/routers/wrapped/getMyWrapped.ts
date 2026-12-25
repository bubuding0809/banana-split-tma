import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import { fetchExchangeRates } from "../../utils/currencyApi.js";
import { toDecimal } from "../../utils/financial.js";
import { buildWrapped } from "./buildWrapped.js";
import { wrappedYear } from "./season.js";

const person = z.object({ userId: z.number(), name: z.string() });

const wrappedSchema = z.object({
  year: z.number(),
  baseCurrency: z.string(),
  asOf: z.date().nullable(),
  isConverted: z.boolean(),
  bills: z.number(),
  people: z.number(),
  groups: z.number(),
  total: z.object({
    amount: z.number(),
    comparison: z
      .discriminatedUnion("kind", [
        z.object({
          kind: z.literal("lastYear"),
          fromMonth: z.number(),
          toMonth: z.number(),
          current: z.number(),
          previous: z.number(),
        }),
        z.object({
          kind: z.literal("group"),
          chatTitle: z.string(),
          mine: z.number(),
          othersAverage: z.number(),
        }),
      ])
      .nullable(),
  }),
  months: z.array(z.number()).length(12),
  topCategory: z
    .object({
      emoji: z.string(),
      title: z.string(),
      amount: z.number(),
      percent: z.number(),
    })
    .nullable(),
  biggestBill: z
    .object({
      description: z.string(),
      chatTitle: z.string(),
      amount: z.number(),
      myShare: z.number(),
      payer: person,
    })
    .nullable(),
  topGroup: z.object({ title: z.string(), bills: z.number() }),
  topPerson: person.extend({ bills: z.number() }).nullable(),
  fronted: z
    .object({
      chatTitle: z.string(),
      paidPercent: z.number(),
      usedPercent: z.number(),
      topPayer: person,
      topPayerPercent: z.number(),
    })
    .nullable(),
  settleSpeed: z
    .object({
      chatTitle: z.string(),
      days: z.number(),
      groupDays: z.number(),
    })
    .nullable(),
});

const outputSchema = z.object({
  year: z.number(),
  /** Null when there are too few bills to say anything. */
  wrapped: wrappedSchema.nullable(),
});

type Output = z.infer<typeof outputSchema>;

export interface Deps {
  now: () => Date;
  fetchRates: (base: string) => Promise<Record<string, number>>;
}

const defaultDeps: Deps = {
  now: () => new Date(),
  fetchRates: async (base) => (await fetchExchangeRates(base)).rates,
};

export async function getMyWrappedHandler(
  callerId: number,
  db: Db,
  deps: Deps = defaultDeps
): Promise<Output> {
  const now = deps.now();
  const year = wrappedYear(now);

  const [user, chats] = await Promise.all([
    db.user.findUnique({
      where: { id: BigInt(callerId) },
      select: { baseCurrency: true },
    }),
    db.chat.findMany({
      where: {
        type: { not: "private" },
        members: { some: { id: BigInt(callerId) } },
      },
      select: {
        id: true,
        title: true,
        timezone: true,
        chatCategories: { select: { id: true, emoji: true, title: true } },
      },
    }),
  ]);
  if (chats.length === 0) return { year, wrapped: null };
  const baseCurrency = user?.baseCurrency ?? "SGD";
  const chatId = { in: chats.map((chat) => chat.id) };

  const [expenses, settlements, transfers] = await Promise.all([
    db.expense.findMany({
      where: { chatId },
      select: {
        chatId: true,
        date: true,
        payerId: true,
        description: true,
        amount: true,
        currency: true,
        categoryId: true,
        recurringTemplateId: true,
        shares: { select: { userId: true, amount: true } },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    db.settlement.findMany({
      where: { chatId },
      select: {
        chatId: true,
        date: true,
        senderId: true,
        receiverId: true,
        amount: true,
        currency: true,
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    db.debtTransfer.findMany({
      where: { OR: [{ sourceChatId: chatId }, { targetChatId: chatId }] },
      select: {
        date: true,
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
  ]);

  const needsRates = expenses.some((e) => e.currency !== baseCurrency);
  const wrapped = buildWrapped({
    userId: callerId,
    year,
    now,
    baseCurrency,
    rates: needsRates ? await deps.fetchRates("USD") : {},
    chats: chats.map((chat) => ({
      id: Number(chat.id),
      title: chat.title,
      timezone: chat.timezone,
      categories: chat.chatCategories,
    })),
    expenses: expenses.map(({ recurringTemplateId, ...expense }) => ({
      ...expense,
      chatId: Number(expense.chatId),
      payerId: Number(expense.payerId),
      amount: toDecimal(expense.amount),
      isRecurring: recurringTemplateId !== null,
      shares: expense.shares.map((share) => ({
        userId: Number(share.userId),
        amount: toDecimal(share.amount),
      })),
    })),
    settlements: settlements.map((settlement) => ({
      ...settlement,
      chatId: Number(settlement.chatId),
      senderId: Number(settlement.senderId),
      receiverId: Number(settlement.receiverId),
      amount: toDecimal(settlement.amount),
    })),
    transfers: transfers.map((transfer) => ({
      ...transfer,
      debtorId: Number(transfer.debtorId),
      creditorId: Number(transfer.creditorId),
      sourceAmount: toDecimal(transfer.sourceAmount),
      targetAmount: toDecimal(transfer.targetAmount),
    })),
  });
  if (!wrapped) return { year, wrapped: null };

  const { biggestBill, topPerson, fronted } = wrapped;
  const ids = [biggestBill?.payerId, topPerson?.userId, fronted?.topPayerId];
  const users = await db.user.findMany({
    where: { id: { in: ids.filter((id) => id !== undefined).map(BigInt) } },
    select: { id: true, firstName: true },
  });
  const names = new Map(users.map((u) => [Number(u.id), u.firstName]));
  const personOf = (userId: number) => ({
    userId,
    name: names.get(userId) ?? "Someone",
  });

  return {
    year,
    wrapped: {
      ...wrapped,
      biggestBill: biggestBill && {
        ...biggestBill,
        payer: personOf(biggestBill.payerId),
      },
      topPerson: topPerson && { ...topPerson, ...personOf(topPerson.userId) },
      fronted: fronted && {
        ...fronted,
        topPayer: personOf(fronted.topPayerId),
      },
    },
  };
}

export default protectedProcedure
  .output(outputSchema)
  .query(async ({ ctx }) => {
    assertNotChatScoped(ctx.session);
    if (!ctx.session.user) {
      throw new TRPCError({
        code: "UNAUTHORIZED",
        message: "User not authenticated",
      });
    }
    return getMyWrappedHandler(Number(ctx.session.user.id), ctx.db);
  });
