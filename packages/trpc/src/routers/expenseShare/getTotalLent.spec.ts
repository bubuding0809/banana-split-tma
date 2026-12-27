import { expect, it } from "vitest";
import { Decimal } from "decimal.js";
import { getTotalLent } from "./getTotalLent.js";

interface Where {
  userId?: { not: number };
  expense: { chatId: number; payerId: number };
}

// 1 paid 30 for three people, and 2 paid 10 for two.
const shares = [
  { payerId: 1, userId: 1, amount: new Decimal(10) },
  { payerId: 1, userId: 2, amount: new Decimal(10) },
  { payerId: 1, userId: 3, amount: new Decimal(10) },
  { payerId: 2, userId: 1, amount: new Decimal(5) },
  { payerId: 2, userId: 2, amount: new Decimal(5) },
];
const db = {
  expenseShare: {
    findMany: async ({ where }: { where: Where }) =>
      shares.filter(
        ({ payerId, userId }) =>
          payerId === where.expense.payerId && userId !== where.userId?.not
      ),
  },
} as never;

it("leaves out what the payer paid for themselves", async () => {
  expect(await getTotalLent({ userId: 1, chatId: 100 }, db)).toBe(20);
});
