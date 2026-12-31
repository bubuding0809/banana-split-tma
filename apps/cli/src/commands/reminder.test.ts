import { describe, it, expect, vi } from "vitest";
import { reminderCommands } from "./reminder.js";

vi.mock("../output.js", () => ({
  success: vi.fn((data) => data),
  error: vi.fn((code, message) => ({ code, message })),
  run: vi.fn(async (cmd, fn) => {
    try {
      return await fn();
    } catch (err: any) {
      return { code: "api_error", message: err.message };
    }
  }),
}));

vi.mock("../caller.js", () => ({ getAccessibleChat: async () => ({}) }));

vi.mock("../scope.js", () => ({
  resolveChatId: vi.fn(async (trpc, chatId) => {
    if (chatId) return Number(chatId);
    return 12345;
  }),
}));

describe("reminder commands", () => {
  it("send-group-reminder should call trpc.telegram.sendGroupReminderMessage", async () => {
    const cmd = reminderCommands.find((c) => c.name === "send-group-reminder");
    const mutateMock = vi
      .fn()
      .mockResolvedValue({ success: true, messageId: 101 });
    const trpcMock = {
      telegram: { sendGroupReminderMessage: { mutate: mutateMock } },
    } as any;

    await cmd?.execute({ "chat-id": "111" }, trpcMock);
    expect(mutateMock).toHaveBeenCalledWith({ chatId: "111" });
  });
});
