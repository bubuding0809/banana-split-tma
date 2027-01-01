import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeV1DeepLink } from "@dko/trpc/src/utils/deepLinkProtocol";
import { takeEarlyTap } from "./earlyTap";
import { paintFirst } from "./inline";
import { opensGroup } from "./launch";

const ID = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const GROUP = encodeV1DeepLink(-1001234567890n, "g");

const open = (path: string, launch: Record<string, string>) =>
  history.replaceState(null, "", `${path}#${new URLSearchParams(launch)}`);
const outline = () => document.querySelector("[data-outline]");
const root = () => document.getElementById("root")!;

beforeEach(() => {
  document.body.innerHTML = '<div id="root"></div>';
});
afterEach(() => {
  vi.useRealTimers();
  document.documentElement.removeAttribute("style");
  document.documentElement.removeAttribute("class");
  delete document.documentElement.dataset.platform;
  document.body.removeAttribute("style");
});

describe("opensGroup", () => {
  it.each([
    [GROUP, true],
    [encodeV1DeepLink(-1001234567890n, "g", "e", ID), true],
    [encodeV1DeepLink(-1001234567890n, "g", "st", ID), true],
    [encodeV1DeepLink(-1001234567890n, "g", "s", ID), false],
    [encodeV1DeepLink(-1001234567890n, "g", "rt", ID), false],
    [encodeV1DeepLink(1001n, "p"), false],
    [encodeV1DeepLink(1001n, "g"), false],
    ["wrapped2026", false],
    [undefined, false],
  ])("%s: %s", (startParam, expected) => {
    expect(opensGroup(startParam)).toBe(expected);
  });
});

describe("paintFirst", () => {
  const launch = {
    tgWebAppPlatform: "ios",
    tgWebAppStartParam: GROUP,
    tgWebAppThemeParams: JSON.stringify({
      bg_color: "#000000",
      secondary_bg_color: "#101012",
    }),
  };

  it("shows the group outline in the colors of the theme", () => {
    open("/home", launch);
    expect(paintFirst()).toBe(true);
    expect(outline()?.textContent).toContain("👥 Group");
    const { classList, style } = document.documentElement;
    expect(classList.contains("dark")).toBe(true);
    expect(style.getPropertyValue("--background")).toBe("#101012");
  });

  it("finds the link in Telegram's data too", () => {
    const { tgWebAppStartParam, ...rest } = launch;
    const data = new URLSearchParams({ start_param: tgWebAppStartParam });
    open("/home", { ...rest, tgWebAppData: data.toString() });
    expect(paintFirst()).toBe(true);
  });

  it("has no header on a computer", () => {
    open("/home", { ...launch, tgWebAppPlatform: "tdesktop" });
    paintFirst();
    expect(outline()?.textContent).not.toContain("👥 Group");
  });

  it("uses the Android look", () => {
    open("/home", { ...launch, tgWebAppPlatform: "android" });
    paintFirst();
    expect(document.documentElement.dataset.platform).toBe("android");
  });

  it("only sets the colors when another page opens", () => {
    open("/home", { ...launch, tgWebAppStartParam: "wrapped2026" });
    expect(paintFirst()).toBe(false);
    expect(outline()).toBeNull();
    expect(document.body.style.backgroundColor).toBe("var(--background)");
  });

  it("leaves the website alone", () => {
    open("/", launch);
    expect(paintFirst()).toBe(false);
    open("/home", {});
    expect(paintFirst()).toBe(false);
    expect(document.body.style.backgroundColor).toBe("");
  });

  it("does not stop the app when the theme is broken", () => {
    open("/home", { ...launch, tgWebAppThemeParams: "{" });
    expect(paintFirst()).toBe(false);
  });

  it("stays over an empty app, and goes with the first screen", async () => {
    open("/home", launch);
    paintFirst();
    root().innerHTML = "<div id='wrap'></div>";
    await Promise.resolve();
    expect(outline()).not.toBeNull();
    root().innerHTML = "<main data-slot='screen'></main>";
    await vi.waitFor(() => expect(outline()).toBeNull());
  });

  it("does not cover an error for long", async () => {
    vi.useFakeTimers();
    open("/home", launch);
    paintFirst();
    root().innerHTML = "<p>Something went wrong</p>";
    await vi.advanceTimersByTimeAsync(3000);
    expect(outline()).toBeNull();
  });

  const tap = (selector: string) =>
    outline()!
      .querySelector(selector)!
      .dispatchEvent(new MouseEvent("click", { bubbles: true }));

  it("keeps a tap on Expense until the app can open the form", () => {
    open("/home", launch);
    paintFirst();
    tap("[data-add-expense] svg");
    expect(takeEarlyTap()).toBe(true);
    // Not again on the next group page.
    expect(takeEarlyTap()).toBe(false);
  });

  it("forgets it after a tap on anything else, in the app too", () => {
    open("/home", launch);
    paintFirst();
    tap("[data-add-expense]");
    document.getElementById("root")!.click();
    expect(outline()!.querySelector("[data-tapped]")).toBeNull();
    expect(takeEarlyTap()).toBe(false);
  });

  it("ignores taps elsewhere, and ones from long ago", () => {
    vi.useFakeTimers();
    open("/home", launch);
    paintFirst();
    tap(".bg-card");
    expect(takeEarlyTap()).toBe(false);
    tap("[data-add-expense]");
    vi.advanceTimersByTime(20_000);
    expect(takeEarlyTap()).toBe(false);
  });
});
