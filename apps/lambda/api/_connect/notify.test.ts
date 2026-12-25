import { expect, it, vi } from "vitest";
import { createConnectedMessage } from "./notify.js";

it("links to the connected apps", async () => {
  const api = {
    getMe: vi.fn().mockResolvedValue({ username: "some_bot" }),
    sendMessage: vi.fn().mockResolvedValue({}),
  };
  await createConnectedMessage(api)(42n, "Claude");
  const [chatId, text, options] = api.sendMessage.mock.calls[0]!;
  expect(chatId).toBe(42);
  expect(text).toContain("Claude is connected");
  expect(options.reply_markup.inline_keyboard[0][0].url).toBe(
    "https://t.me/some_bot?startapp=apps"
  );
});
