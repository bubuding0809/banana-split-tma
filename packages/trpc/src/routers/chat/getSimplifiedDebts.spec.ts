import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import type { Db } from "../../trpc.js";
import { getMyBalancesAcrossChatsHandler } from "../expenseShare/getMyBalancesAcrossChats.js";
import { getSimplifiedDebtsHandler } from "./getSimplifiedDebts.js";
import { getSimplifiedDebtsMultiCurrencyHandler } from "./getSimplifiedDebtsMultiCurrency.js";

const chatId = -10;
const [ANN, BEN, CAT, DAN] = [1, 2, 3, 4];

const makeDb = (
  shares: [from: number, to: number, amount: number, currency?: string][],
  order?: string
) => {
  const members = [ANN, BEN, CAT, DAN].map((id) => ({
    id: BigInt(id),
    username: null,
    firstName: `P${id}`,
    lastName: null,
  }));
  const chat = {
    id: BigInt(chatId),
    title: "Trip",
    debtSimplificationEnabled: true,
    members,
  };
  return {
    chat: { findUnique: async () => chat, findMany: async () => [chat] },
    user: { findMany: async () => members },
    expenseShare: {
      findMany: async () =>
        shares.map(([from, to, amount, currency = "SGD"]) => ({
          userId: BigInt(from),
          amount: new Decimal(amount),
          expense: { chatId: BigInt(chatId), payerId: BigInt(to), currency },
        })),
    },
    settlement: { findMany: async () => [] },
    debtTransfer: { findMany: async () => [] },
    appSetting: { findUnique: async () => (order ? { value: order } : null) },
  } as unknown as Db;
};
/** Balances: Ann -30, Ben -10, Cat +25, Dan +15. */
const shares: Parameters<typeof makeDb>[0] = [
  [ANN, CAT, 25],
  [ANN, DAN, 5],
  [BEN, DAN, 10],
];

const list = async (db: Db) =>
  (
    await getSimplifiedDebtsHandler({ chatId, currency: "SGD" }, db)
  ).simplifiedDebts.map((d) => `${d.fromUserId}>${d.toUserId} ${d.amount}`);

describe("simplified debts of a group", () => {
  it("is in the steady order", async () => {
    expect(await list(makeDb(shares))).toEqual(["1>3 25", "2>4 10", "1>4 5"]);
  });

  it("is in the order from before once that is set", async () => {
    expect(await list(makeDb(shares, "old"))).toEqual([
      "2>3 10",
      "1>3 15",
      "1>4 15",
    ]);
  });

  it.each([undefined, "old"])(
    "is the same on the page with all groups, order: %s",
    async (order) => {
      const db = makeDb(shares, order);
      const debts = await list(db);
      for (const id of [ANN, BEN, CAT, DAN]) {
        const { balances } = await getMyBalancesAcrossChatsHandler(id, db);
        const mine = balances[0]!.counterparties.map(({ userId, net }) =>
          net > 0 ? `${userId}>${id} ${net}` : `${id}>${userId} ${-net}`
        );
        expect(mine.sort()).toEqual(
          debts
            .filter((d) => d.split(" ")[0]!.split(">").includes(`${id}`))
            .sort()
        );
      }
    }
  );

  it("says who is between two people, only in the steady order", async () => {
    const chain: typeof shares = [
      [ANN, BEN, 10],
      [BEN, CAT, 10],
    ];
    const of = async (order?: string) =>
      (
        await getSimplifiedDebtsMultiCurrencyHandler(
          { chatId },
          makeDb(chain, order)
        )
      ).simplifiedDebts[0]!.balances[0]!.viaUserId;
    expect(await of()).toBe(BEN);
    expect(await of("old")).toBeUndefined();
  });

  it("keeps currencies apart, and is empty for one that is not used", async () => {
    const db = makeDb([...shares, [CAT, ANN, 7, "JPY"]]);
    const jpy = await getSimplifiedDebtsHandler(
      { chatId, currency: "JPY" },
      db
    );
    expect(jpy.simplifiedDebts).toEqual([
      { fromUserId: CAT, toUserId: ANN, amount: 7 },
    ]);
    const usd = await getSimplifiedDebtsHandler(
      { chatId, currency: "USD" },
      db
    );
    expect(usd.simplifiedDebts).toEqual([]);
    expect(usd.transactionReduction.original).toBe(0);
    expect(usd.chatMembers).toHaveLength(4);
  });
});
