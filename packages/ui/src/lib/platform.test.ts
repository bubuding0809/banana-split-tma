import { describe, expect, it } from "vitest";
import { platformLook } from "./platform";

describe("platformLook", () => {
  it.each(["android", "android_x"])("%s gets the Android look", (platform) => {
    expect(platformLook(platform)).toBe("android");
  });

  it.each([
    "ios",
    "macos",
    "tdesktop",
    "unigram",
    "web",
    "weba",
    "webk",
    "unknown",
    "Android phone",
    "",
    undefined,
  ])("%s gets the iOS look", (platform) => {
    expect(platformLook(platform)).toBe("ios");
  });
});
