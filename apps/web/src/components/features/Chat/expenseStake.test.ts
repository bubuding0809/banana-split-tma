import { describe, expect, it } from "vitest";
import { expenseStake } from "./expenseStake";

const ME = 1;
const stake = (payerId: number, shares: Record<number, number>, amount = 60) =>
  expenseStake(
    {
      payerId,
      amount,
      shares: Object.entries(shares).map(([userId, share]) => ({
        userId: Number(userId),
        amount: share,
      })),
    },
    ME
  );

describe("expenseStake", () => {
  it("is your share when someone else paid", () => {
    expect(stake(2, { 1: 20, 2: 20, 3: 20 })).toEqual({
      label: "Your share",
      amount: 20,
    });
  });

  it("is what the others owe you when you paid", () => {
    expect(stake(ME, { 1: 20, 2: 20, 3: 20 })).toEqual({
      label: "You lent",
      amount: 40,
    });
  });

  it("is everything when you paid and are not in the split", () => {
    expect(stake(ME, { 2: 30, 3: 30 })).toEqual({
      label: "You lent",
      amount: 60,
    });
  });

  it("is your share when you paid only for yourself", () => {
    expect(stake(ME, { 1: 60 })).toEqual({ label: "Your share", amount: 60 });
  });

  it("is nothing when you neither paid nor share", () => {
    expect(stake(2, { 2: 30, 3: 30 })).toEqual({ label: "Not involved" });
  });

  it("adds cents without rounding errors", () => {
    expect(stake(ME, { 2: 0.1, 3: 0.2 }, 0.3)).toEqual({
      label: "You lent",
      amount: 0.3,
    });
  });
});
