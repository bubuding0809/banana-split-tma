import { Decimal } from "decimal.js";
import { describe, expect, it } from "vitest";
import {
  followPeaks,
  followWaits,
  type GroupLedger,
  type LedgerEvent,
} from "./debts.js";

const [A, B, C] = [1, 2, 3];
const day = (n: number, hour = 0) => new Date(Date.UTC(2026, 0, n, hour));
const expense = (
  at: Date,
  payerId: number,
  shares: Record<number, number>,
  currency = "USD"
): LedgerEvent => ({
  kind: "expense",
  at,
  currency,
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
  moved?: { id: string; leaves: boolean }
): LedgerEvent => ({
  kind: "payment",
  at,
  currency: "USD",
  senderId,
  receiverId,
  amount: new Decimal(amount),
  moved,
});
const group = (events: LedgerEvent[], simplify = false): GroupLedger => ({
  simplify,
  events,
});
const options = {
  from: day(1),
  to: day(31),
  rateOf: (currency: string) => new Decimal(currency === "JPY" ? 0.01 : 1),
};
const peaks = (...groups: GroupLedger[]) =>
  followPeaks(groups, options).map((p) => [
    p.debtorId,
    p.creditorId,
    p.amount.toNumber(),
    p.on.getUTCDate(),
    p.now.toNumber(),
  ]);
const waits = (...groups: GroupLedger[]) =>
  followWaits(groups, options).map((w) => [
    w.senderId,
    w.receiverId,
    w.hours / 24,
    w.payments,
  ]);

describe("followPeaks", () => {
  it("finds the most that was owed, and what is left", () => {
    expect(
      peaks(
        group([
          expense(day(1), A, { [A]: 5, [B]: 30 }),
          expense(day(3), A, { [B]: 20 }),
          payment(day(5), B, A, 40),
        ])
      )
    ).toEqual([[B, A, 50, 3, 10]]);
  });

  it("shows simplified debts the way the app does", () => {
    // A owes B and B owes C, so the app tells A to pay C.
    const events = [
      expense(day(2), B, { [A]: 30 }),
      expense(day(2), C, { [B]: 30 }),
    ];
    expect(peaks(group(events, true))).toEqual([[A, C, 30, 2, 30]]);
    expect(peaks(group(events))).toEqual([
      [A, B, 30, 2, 30],
      [B, C, 30, 2, 30],
    ]);
  });

  it("nets groups and currencies", () => {
    expect(
      peaks(
        group([expense(day(2), A, { [B]: 5000 }, "JPY")], true),
        group([expense(day(2), B, { [A]: 20 })])
      )
    ).toEqual([[B, A, 30, 2, 30]]);
  });

  it("ignores what came and went within a day", () => {
    expect(
      peaks(
        group([
          expense(day(2, 3), A, { [B]: 900 }),
          payment(day(2, 5), B, A, 900),
          expense(day(4), A, { [B]: 10 }),
        ])
      )
    ).toEqual([[B, A, 10, 4, 10]]);
  });

  it("counts what was still owed when the year began", () => {
    const before = new Date(Date.UTC(2025, 10, 1));
    expect(
      peaks(group([expense(before, A, { [B]: 70 }), payment(day(9), B, A, 70)]))
    ).toEqual([[B, A, 70, 1, 0]]);
  });
});

describe("followWaits", () => {
  it("is quick for who pays often, though the tab is never empty", () => {
    const weeks = [1, 8, 15, 22];
    expect(
      waits(
        group(
          weeks.flatMap((d) => [
            expense(day(d), A, { [B]: 20 }),
            expense(day(d + 2), A, { [B]: 10 }),
            payment(day(d + 2, 1), B, A, 20),
          ])
        )
      )[0]![2]
    ).toBeLessThan(8);
  });

  it("pays the oldest first, and weighs by amount", () => {
    expect(
      waits(
        group([
          expense(day(1), A, { [B]: 10 }),
          expense(day(5), A, { [B]: 30 }),
          payment(day(9), B, A, 40),
        ])
      )
    ).toEqual([[B, A, 5, 1]]);
  });

  it("credits who was paid, when the app sent the money elsewhere", () => {
    expect(
      waits(
        group(
          [
            expense(day(1), B, { [A]: 30 }),
            expense(day(2), C, { [B]: 30 }),
            payment(day(4), A, C, 30),
          ],
          true
        )
      )
    ).toEqual([[A, C, 3, 1]]);
  });

  it("does not count paying ahead or owing nothing", () => {
    expect(waits(group([payment(day(2), B, A, 40)]))).toEqual([]);
  });

  it("remembers how old a debt is when it moves to another group", () => {
    expect(
      waits(
        group([
          payment(day(10), A, B, 50, { id: "1", leaves: false }),
          payment(day(12), B, A, 50),
        ]),
        group([
          expense(day(2), A, { [B]: 50 }),
          payment(day(10), B, A, 50, { id: "1", leaves: true }),
        ])
      )
    ).toEqual([[B, A, 10, 1]]);
  });
});
