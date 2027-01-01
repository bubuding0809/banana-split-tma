import { beforeEach, describe, expect, it, vi } from "vitest";
import type { BroadcastContext } from "../../services/broadcast.js";
import type { Db } from "../../trpc.js";
import { listNewHome, sendNewHome } from "./newHome.js";

const { createBroadcast } = vi.hoisted(() => ({ createBroadcast: vi.fn() }));
vi.mock("../../services/broadcast.js", () => ({ createBroadcast }));
vi.mock("../../services/clip.js", () => ({
  fetchClip: async () => Buffer.from("clip"),
}));

const db = {
  user: {
    findMany: vi.fn(async ({ where }) =>
      [1n, 2n]
        .filter((id) => where.id?.in.includes(id) ?? true)
        .map((id) => ({ id, firstName: `Friend ${id}`, lastName: null }))
    ),
    count: async () => 5,
  },
  broadcastDelivery: {
    findMany: async () => [{ userId: 2n, status: "SENT" }],
  },
};
const asDb = db as unknown as Db;
const ctx = {
  db: asDb,
  teleBot: { getMe: async () => ({ username: "some_bot" }) },
} as unknown as BroadcastContext;

beforeEach(() => {
  createBroadcast.mockReset();
  createBroadcast.mockResolvedValue({ successCount: 1, failCount: 0 });
});

describe("the message about the new home screen", () => {
  it("lists who can get it and is in a group, and sends nothing", async () => {
    const { people, total } = await listNewHome(asDb);
    expect(people.map(({ message }) => message)).toEqual(["none", "sent"]);
    expect(total).toBe(5);
    expect(db.user.findMany.mock.calls[0]![0].where).toEqual({
      botCanMessage: true,
      chats: { some: { type: { in: ["group", "supergroup"] } } },
    });
    expect(createBroadcast).not.toHaveBeenCalled();
  });

  it("opens the walkthrough, and skips who got it or cannot", async () => {
    expect(await sendNewHome(ctx, [1n, 2n, 3n])).toEqual({
      sent: 1,
      failed: 0,
      skipped: 2,
    });
    expect(createBroadcast.mock.calls[0]![1]).toMatchObject({
      targetUserIds: [1],
      media: { kind: "animation", filename: "new-home.mp4" },
      button: { url: "https://t.me/some_bot?startapp=newhome" },
    });
  });

  it("goes to somebody twice only when asked", async () => {
    await sendNewHome(ctx, [2n]);
    expect(createBroadcast).not.toHaveBeenCalled();
    await sendNewHome(ctx, [2n], true);
    expect(createBroadcast.mock.calls[0]![1].targetUserIds).toEqual([2]);
  });
});
