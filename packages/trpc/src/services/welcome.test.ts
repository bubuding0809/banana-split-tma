import { GrammyError } from "grammy";
import { expect, it, vi } from "vitest";
import { sendWelcome, welcomeText } from "./welcome.js";

const setup = (sendPhoto = vi.fn().mockResolvedValue({})) => {
  const api = { sendPhoto, sendMessage: vi.fn().mockResolvedValue({}) };
  const log = { warn: vi.fn() };
  const send = (kind: "first" | "fromApp" | "back") =>
    sendWelcome(
      { api, log, botUsername: "testbot" },
      { id: 7, firstName: "Jo_e" },
      kind
    );
  return { api, log, send };
};

it("escapes a name", () => {
  expect(welcomeText("first", "Jo_e.")).toContain("Hey Jo\\_e\\.\\!");
});

it("leads to their own page, and to a group of their choice", async () => {
  const { api, send } = setup();
  await send("back");
  const [[page], [group]] =
    api.sendMessage.mock.calls[0]![2].reply_markup.inline_keyboard;
  expect(page.url).toBe("https://t.me/testbot?startapp=v1_p_7");
  expect(group.url).toBe("https://t.me/testbot?startgroup=true");
});

it("still says hello when the picture does not work", async () => {
  const { api, send } = setup(vi.fn().mockRejectedValue(new Error("offline")));
  await send("first");
  expect(api.sendMessage).toHaveBeenCalledOnce();
});

it("does not try again with somebody it can't message", async () => {
  const refused = new GrammyError(
    "Call failed",
    {
      ok: false,
      error_code: 403,
      description: "Forbidden: bot was blocked by the user",
    },
    "sendPhoto",
    {}
  );
  const { api, send } = setup(vi.fn().mockRejectedValue(refused));
  await expect(send("first")).rejects.toBe(refused);
  expect(api.sendMessage).not.toHaveBeenCalled();
});
