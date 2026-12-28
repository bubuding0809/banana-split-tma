import { expect, it } from "vitest";
import { splitShares } from "./splitShares";

const split = (
  splitMode: Parameters<typeof splitShares>[0]["splitMode"],
  amounts: number[],
  amount = 100
) =>
  splitShares({
    amount,
    splitMode,
    participantIds: amounts.map((_, i) => i + 1),
    customSplits: amounts.map((value, i) => ({ userId: i + 1, amount: value })),
  }).map((share) => share.amount);

it("splits like the server, in whole cents", () => {
  expect(split("EQUAL", [0, 0, 0])).toEqual([33.33, 33.33, 33.33]);
  expect(split("EXACT", [10.1, 89.9])).toEqual([10.1, 89.9]);
  expect(split("PERCENTAGE", [12.5, 87.5], 30)).toEqual([3.75, 26.25]);
  expect(split("SHARES", [1, 2])).toEqual([33.33, 66.67]);
});
