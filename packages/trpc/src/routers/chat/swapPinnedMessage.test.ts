import { describe, expect, it, vi } from "vitest";
import { swapPinnedMessageHandler } from "./swapPinnedMessage.js";

const swap = async (chat: { pinnedMessageId: number | null } | null) => {
  const update = vi.fn();
  const db = {
    chat: { findUnique: vi.fn().mockResolvedValue(chat), update },
  } as unknown as Parameters<typeof swapPinnedMessageHandler>[1];
  const old = await swapPinnedMessageHandler({ chatId: -5, messageId: 9 }, db);
  return { old, update };
};

describe("swapPinnedMessage", () => {
  it("keeps the new one and returns the old one", async () => {
    const { old, update } = await swap({ pinnedMessageId: 4 });
    expect(old).toBe(4);
    expect(update).toHaveBeenCalledWith({
      where: { id: -5n },
      data: { pinnedMessageId: 9 },
    });
  });

  it("has nothing to return the first time", async () => {
    expect((await swap({ pinnedMessageId: null })).old).toBeNull();
  });

  it("skips groups we don't know", async () => {
    const { old, update } = await swap(null);
    expect(old).toBeNull();
    expect(update).not.toHaveBeenCalled();
  });
});
