import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import TelegramScreen from "./TelegramScreen";

const theme = vi.hoisted(() => ({ colors: {}, isDark: true }));
vi.mock("@telegram-apps/sdk-react", () => ({
  themeParams: { state: "state", isDark: "isDark" },
  viewport: { isFullscreen: "isFullscreen" },
  useSignal: (signal: string) =>
    signal === "state" ? theme.colors : theme.isDark,
}));

const root = document.documentElement;

describe("TelegramScreen", () => {
  afterEach(cleanup);

  it("applies the user's Telegram theme", () => {
    theme.colors = { secondaryBgColor: "#0e1621", sectionBgColor: "#17212b" };
    theme.isDark = true;
    render(<TelegramScreen>Page</TelegramScreen>);
    expect(root.classList.contains("dark")).toBe(true);
    expect(root.style.getPropertyValue("--background")).toBe("#0e1621");
    expect(root.style.getPropertyValue("--card")).toBe("#17212b");
  });

  it("leaves nothing behind for pages that have not moved", () => {
    const { unmount } = render(<TelegramScreen>Page</TelegramScreen>);
    unmount();
    expect(root.classList.contains("dark")).toBe(false);
    expect(root.getAttribute("style") ?? "").toBe("");
    expect(document.body.style.backgroundColor).toBe("");
  });

  it("uses the light palette for light themes", () => {
    theme.isDark = false;
    render(<TelegramScreen>Page</TelegramScreen>);
    expect(root.classList.contains("dark")).toBe(false);
  });
});
