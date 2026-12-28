import { describe, expect, it } from "vitest";
import { combineNotices } from "./combineDebts.js";

describe("combineNotices", () => {
  it("sends each group one message, with all that moved", () => {
    const move = { fromUserId: 1, toUserId: 2, currency: "SGD" };
    const notices = combineNotices(
      [
        { ...move, amount: 30, sourceChatId: 10, targetChatId: 20 },
        { ...move, amount: 15, sourceChatId: 30, targetChatId: 20 },
      ],
      (id) => `User ${id}`,
      (id) => `Group ${id}.`
    );
    expect(notices.map(({ chatId }) => chatId)).toEqual([10, 20, 30]);
    expect(notices.map(({ message }) => message.split("\n").length)).toEqual([
      2, 3, 2,
    ]);
    expect(notices[1]!.message).toContain("moved from *Group 10\\.*");
  });

  it("strikes them out when it is undone", () => {
    const [notice] = combineNotices(
      [
        {
          fromUserId: 1,
          toUserId: 2,
          currency: "SGD",
          amount: 30,
          sourceChatId: 10,
          targetChatId: 20,
        },
      ],
      (id) => `User ${id}`,
      (id) => `Group ${id}`,
      true
    );
    const [title, line] = notice!.message.split("\n");
    expect(title).toContain("undone");
    expect(line).toMatch(/^~.*moved to \*Group 20\*~$/);
  });
});
