import { describe, expect, it } from "vitest";
import { telegramPlatform } from "./telegramPlatform.js";

describe("telegramPlatform", () => {
  it.each([
    "android",
    "android_x",
    "ios",
    "macos",
    "tdesktop",
    "unigram",
    "web",
    "weba",
    "webk",
  ])("keeps %s", (platform) => {
    expect(telegramPlatform(platform)).toBe(platform);
  });

  it.each(["", "Android", "windows", "ios, android", 'x"}\n{"level":50'])(
    "calls %j other",
    (value) => {
      expect(telegramPlatform(value)).toBe("other");
    }
  );

  it("calls a missing header unknown", () => {
    expect(telegramPlatform(undefined)).toBe("unknown");
    expect(telegramPlatform([])).toBe("unknown");
  });

  it("reads the first of a repeated header", () => {
    expect(telegramPlatform(["ios", "android"])).toBe("ios");
    expect(telegramPlatform(["nope", "ios"])).toBe("other");
  });
});
