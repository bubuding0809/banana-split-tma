import { describe, expect, it } from "vitest";
import { toStoredSplits } from "./createExpenseWithRecurrence.js";

describe("toStoredSplits", () => {
  it("keeps splits as JSON that gives the same user IDs back", () => {
    // Regression: BigInt IDs made every uneven recurring expense fail.
    const splits = [
      { userId: 7000000001n, amount: 70 },
      { userId: 2n, amount: 30 },
    ];
    const stored = JSON.parse(JSON.stringify(toStoredSplits(splits)));
    expect(
      stored.map((s: { userId: string; amount: number }) => ({
        userId: BigInt(s.userId),
        amount: s.amount,
      }))
    ).toEqual(splits);
  });

  it("stores nothing for an even split", () => {
    expect(toStoredSplits(undefined)).toBeUndefined();
  });
});
