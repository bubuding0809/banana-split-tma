import { describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { disconnectAppHandler } from "./disconnect.js";
import { listConnectedAppsHandler } from "./list.js";

const ID = "00000000-0000-4000-8000-000000000001";

const makeDb = (count = 1) => {
  const connectedApp = {
    findMany: vi.fn(async () => []),
    updateMany: vi.fn(async () => ({ count })),
  };
  return { db: { connectedApp } as unknown as Db, connectedApp };
};

describe("connected apps", () => {
  it("lists only the caller's own, live connections", async () => {
    const { db, connectedApp } = makeDb();
    await listConnectedAppsHandler(db, 42);
    expect(connectedApp.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          userId: 42n,
          revokedAt: null,
          generation: { gt: 0 },
        }),
      })
    );
  });

  it("disconnects only the caller's own", async () => {
    const { db, connectedApp } = makeDb();
    await disconnectAppHandler({ id: ID }, db, 42);
    expect(connectedApp.updateMany).toHaveBeenCalledWith({
      where: { id: ID, userId: 42n, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
  });

  it("says so when there is nothing to disconnect", async () => {
    const { db } = makeDb(0);
    await expect(disconnectAppHandler({ id: ID }, db, 42)).rejects.toThrow(
      "already disconnected"
    );
  });

  it("needs a person", async () => {
    const { db } = makeDb();
    await expect(listConnectedAppsHandler(db)).rejects.toThrow();
    await expect(disconnectAppHandler({ id: ID }, db)).rejects.toThrow();
  });
});
