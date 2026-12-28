import type { Api } from "grammy";
import { expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { createExpenseHandler, inputSchema } from "./createExpense.js";

vi.mock("../../utils/chatValidation.js", () => ({
  assertUsersInChat: vi.fn(),
}));

const input = {
  chatId: -100,
  creatorId: 1,
  payerId: 1,
  description: "Ramen",
  amount: 30,
  currency: "SGD",
  splitMode: "EQUAL",
  participantIds: [1],
  sendNotification: false,
};

it("saves under the ID the client chose", async () => {
  const id = "6f9f1c1e-6a52-4a39-9d0c-0d7a5f6f3b11";
  const create = vi.fn(async ({ data }: { data: object }) => ({
    ...data,
    id,
  }));
  const tx = { expense: { create }, expenseShare: { createMany: vi.fn() } };
  const db = {
    $transaction: (run: (client: typeof tx) => unknown) => run(tx),
  } as unknown as Db;
  await createExpenseHandler(
    inputSchema.parse({ ...input, id }),
    db,
    {} as unknown as Api
  );
  expect(create.mock.calls[0]![0].data).toMatchObject({ id });
});

it("only takes a UUID, and does not need one", () => {
  expect(inputSchema.safeParse({ ...input, id: "ramen" }).success).toBe(false);
  expect(inputSchema.safeParse(input).success).toBe(true);
});
