import { Decimal } from "decimal.js";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { Db, protectedProcedure } from "../../trpc.js";
import { assertNotChatScoped } from "../../middleware/chatScope.js";
import { fetchExchangeRates } from "../../utils/currencyApi.js";
import { convertNativeToBase } from "../../utils/currencyConversion.js";
import { balancesIn, loadBalanceChats } from "./getMyBalancesAcrossChats.js";

const outputSchema = z.object({
  /** The caller's own currency. All amounts are in it. */
  baseCurrency: z.string(),
  groups: z.array(
    z.object({
      chatId: z.number(),
      title: z.string(),
      memberCount: z.number(),
      owe: z.number(),
      owed: z.number(),
      net: z.number(),
      lastExpenseAt: z.date().nullable(),
    })
  ),
});

type Output = z.infer<typeof outputSchema>;

export interface Deps {
  loadChats: typeof loadBalanceChats;
  fetchRates: (base: string) => Promise<Record<string, number>>;
}

const defaultDeps: Deps = {
  loadChats: loadBalanceChats,
  fetchRates: async (base) => (await fetchExchangeRates(base)).rates,
};

/** All groups of the caller, settled ones too, with what is open in each. */
export async function getMyGroupsHandler(
  callerId: number,
  db: Db,
  deps: Deps = defaultDeps
): Promise<Output> {
  const where = {
    type: { in: ["group" as const, "supergroup" as const] },
    members: { some: { id: BigInt(callerId) } },
  };
  const [user, loaded, lastExpenses] = await Promise.all([
    db.user.findUnique({
      where: { id: BigInt(callerId) },
      select: { baseCurrency: true },
    }),
    deps.loadChats(db, where),
    db.expense.groupBy({
      by: ["chatId"],
      where: { chat: where },
      _max: { createdAt: true },
    }),
  ]);
  const baseCurrency = user?.baseCurrency ?? "SGD";

  const openIn = new Map(
    balancesIn(callerId, loaded).map((chat) => [
      chat.chatId,
      chat.counterparties,
    ])
  );
  const isForeign = [...openIn.values()]
    .flat()
    .some(({ currency }) => currency !== baseCurrency);
  const rates = isForeign ? await deps.fetchRates("USD") : {};
  const lastExpenseIn = new Map(
    lastExpenses.map(({ chatId, _max }) => [Number(chatId), _max.createdAt])
  );

  const groups = loaded.chats.map((chat) => {
    const chatId = Number(chat.id);
    // One amount for each person, so that two currencies can cancel out.
    const nets = new Map<number, Decimal>();
    for (const { userId, net, currency } of openIn.get(chatId) ?? []) {
      const inBase = convertNativeToBase(net, currency, baseCurrency, rates);
      if (inBase === null) continue;
      nets.set(userId, (nets.get(userId) ?? new Decimal(0)).plus(inBase));
    }
    const sum = (sign: 1 | -1) =>
      [...nets.values()]
        .filter((net) => net.times(sign).greaterThan(0))
        .reduce((total, net) => total.plus(net.abs()), new Decimal(0))
        .toDecimalPlaces(2);
    const owe = sum(-1);
    const owed = sum(1);
    return {
      chatId,
      title: chat.title,
      memberCount: chat.members.length,
      owe: owe.toNumber(),
      owed: owed.toNumber(),
      net: owed.minus(owe).toNumber(),
      lastExpenseAt: lastExpenseIn.get(chatId) ?? null,
    };
  });

  return { baseCurrency, groups };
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
    return getMyGroupsHandler(Number(ctx.session.user.id), ctx.db);
  });
