import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { retrieveLaunchParams } from "@telegram-apps/sdk-react";
import { getLook, setLook } from "@repo/ui/lib/platform";
import { applyLook } from "./look";

vi.mock("@telegram-apps/sdk-react", () => ({ retrieveLaunchParams: vi.fn() }));

const openedFrom = (platform: string) =>
  vi
    .mocked(retrieveLaunchParams)
    .mockReturnValue({ platform } as ReturnType<typeof retrieveLaunchParams>);

describe("applyLook", () => {
  beforeEach(() => history.replaceState(null, "", "/"));
  afterEach(() => {
    setLook("ios");
    vi.unstubAllEnvs();
  });

  it("uses the Android look in Telegram for Android", () => {
    openedFrom("android");
    applyLook();
    expect(getLook()).toBe("android");
  });

  it.each(["ios", "tdesktop"])("leaves the page unmarked on %s", (platform) => {
    openedFrom(platform);
    applyLook();
    expect(document.documentElement.dataset.platform).toBeUndefined();
  });

  it("does not throw outside Telegram", () => {
    vi.mocked(retrieveLaunchParams).mockImplementation(() => {
      throw new Error("no launch params");
    });
    applyLook();
    expect(getLook()).toBe("ios");
  });

  it("can be forced in development only", () => {
    openedFrom("ios");
    history.replaceState(null, "", "/?look=android");
    applyLook();
    expect(getLook()).toBe("android");

    vi.stubEnv("DEV", false);
    applyLook();
    expect(getLook()).toBe("ios");
  });
});
