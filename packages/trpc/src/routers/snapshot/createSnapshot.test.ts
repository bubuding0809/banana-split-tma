import { Prisma } from "@dko/database";
import { expect, it } from "vitest";
import type { Db } from "../../trpc.js";
import { createSnapshotHandler } from "./createSnapshot.js";

const input = { chatId: -100, creatorId: 7, title: "Trip", expenseIds: ["e1"] };
const taken = new Prisma.PrismaClientKnownRequestError("Unique constraint", {
  code: "P2002",
  clientVersion: "6",
});
const db = {
  chat: { findUnique: async () => ({ members: [{ id: 7n }] }) },
  user: { findMany: async () => [{ id: 7n }], count: async () => 1 },
  expense: { findMany: async () => [{ id: "e1" }] },
  expenseSnapshot: {
    create: async () => {
      throw taken;
    },
  },
} as unknown as Db;

it("says that a snapshot sent again was already saved", async () => {
  await expect(
    createSnapshotHandler({ ...input, id: "s1" }, db)
  ).rejects.toMatchObject({ code: "CONFLICT" });
});

it("leaves other errors as they are", async () => {
  await expect(createSnapshotHandler(input, db)).rejects.toBe(taken);
});
