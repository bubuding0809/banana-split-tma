import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import { followBalances, type LedgerEvent } from "./balances.js";

const [A, B, C] = [1, 2, 3];
const day = (n: number) => new Date(Date.UTC(2026, 0, n));
const expense = (
  at: Date,
  payerId: number,
  shares: Record<number, number>
): LedgerEvent => ({
  kind: "expense",
  at,
  payerId,
  shares: Object.entries(shares).map(([id, amount]) => ({
    userId: Number(id),
    amount: new Decimal(amount),
  })),
});
const payment = (
  at: Date,
  senderId: number,
  receiverId: number,
  amount: number,
  isPayment = true
): LedgerEvent => ({
  kind: "payment",
  at,
  senderId,
  receiverId,
  amount: new Decimal(amount),
  isPayment,
});

describe("followBalances", () => {
  it("closes a simplified debt that was paid to somebody else", () => {
    // A owes B and B owes C, so the app tells A to pay C directly.
    const { owed, cleared } = followBalances([
      expense(day(1), B, { [A]: 30 }),
      expense(day(2), C, { [B]: 30 }),
      payment(day(5), A, C, 30),
    ]);
    expect(owed.size).toBe(0);
    expect(cleared).toEqual([
      { userId: A, from: day(1), to: day(5), owedTo: [C] },
    ]);
  });

  it("does not call the middleman a debtor or a creditor", () => {
    const { owed } = followBalances([
      expense(day(1), B, { [A]: 30 }),
      expense(day(2), C, { [B]: 30 }),
    ]);
    expect([...owed]).toEqual([
      [C, { since: day(2), amount: new Decimal(30) }],
    ]);
  });

  it("counts from when the group last owed nothing", () => {
    const { owed } = followBalances([
      expense(day(1), A, { [B]: 10 }),
      payment(day(3), B, A, 10),
      expense(day(8), A, { [A]: 20, [B]: 20 }),
      payment(day(9), B, A, 5),
      expense(day(10), A, { [B]: 5 }),
    ]);
    expect(owed.get(A)).toEqual({ since: day(8), amount: new Decimal(20) });
  });

  it("does not count paying the next bill or a moved debt as paying up", () => {
    expect(
      followBalances([
        expense(day(1), A, { [B]: 10 }),
        expense(day(2), B, { [A]: 10 }),
        expense(day(3), A, { [B]: 10 }),
        payment(day(4), B, A, 10, false),
      ]).cleared
    ).toEqual([]);
  });

  it("ignores what a currency conversion leaves over", () => {
    const { owed, cleared } = followBalances([
      expense(day(1), A, { [B]: 200 }),
      payment(day(4), B, A, 196),
    ]);
    expect(owed.size).toBe(0);
    expect(cleared).toHaveLength(1);
  });

  it("keeps a tab open after a part of it is paid", () => {
    const { owed, cleared } = followBalances([
      expense(day(1), A, { [B]: 200 }),
      payment(day(4), B, A, 150),
    ]);
    expect(owed.get(A)).toEqual({ since: day(1), amount: new Decimal(50) });
    expect(cleared).toEqual([]);
  });
});
