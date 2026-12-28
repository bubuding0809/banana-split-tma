import { describe, expect, it } from "vitest";
import { isDarkColor, telegramThemeVars } from "./telegram-theme";

const NIGHT = {
  backgroundColor: "#17212b",
  buttonColor: "#5288c1",
  buttonTextColor: "#ffffff",
  destructiveTextColor: "#ec3942",
  hintColor: "#708499",
  secondaryBackgroundColor: "#0e1621",
  sectionBackgroundColor: "#17212b",
  sectionHeaderTextColor: "#6ab3f3",
  sectionSeparatorColor: "#111921",
  subtitleTextColor: "#718199",
  textColor: "#f5f5f5",
};

describe("telegramThemeVars", () => {
  it("maps a full theme", () => {
    expect(telegramThemeVars(NIGHT)).toMatchObject({
      "--background": "#0e1621",
      "--border": "#111921",
      "--card": "#17212b",
      "--destructive": "#ec3942",
      "--drawer": "#0e1621",
      "--foreground": "#f5f5f5",
      "--muted-foreground": "#718199",
      "--primary": "#5288c1",
      "--primary-foreground": "#ffffff",
      "--section-label": "#6ab3f3",
    });
  });

  it("reads the names used by themeParams.state", () => {
    const {
      backgroundColor,
      secondaryBackgroundColor,
      sectionBackgroundColor,
      ...rest
    } = NIGHT;
    expect(
      telegramThemeVars({
        ...rest,
        bgColor: backgroundColor,
        secondaryBgColor: secondaryBackgroundColor,
        sectionBgColor: sectionBackgroundColor,
      })
    ).toEqual(telegramThemeVars(NIGHT));
  });

  it("leaves everything to the defaults when Telegram sends nothing", () => {
    expect(telegramThemeVars({})).toEqual({});
  });

  it("ignores malformed colors", () => {
    expect(
      telegramThemeVars({ textColor: "red; } body { display: none" })
    ).toEqual({});
  });

  it("falls back for older Telegram versions", () => {
    const vars = telegramThemeVars({
      backgroundColor: "#ffffff",
      hintColor: "#999999",
      secondaryBackgroundColor: "#efeff4",
    });
    expect(vars["--card"]).toBe("#ffffff");
    expect(vars["--muted-foreground"]).toBe("#999999");
  });

  it("titles use the accent on Android when Telegram sends no title color", () => {
    const colors = { accentTextColor: "#1c93e3", hintColor: "#a8a8a8" };
    expect(telegramThemeVars(colors)["--section-label"]).toBe("#a8a8a8");
    expect(telegramThemeVars(colors, "android")["--section-label"]).toBe(
      "#1c93e3"
    );
  });

  it("keeps cards visible when card and page share a color", () => {
    const vars = telegramThemeVars({
      secondaryBackgroundColor: "#000000",
      sectionBackgroundColor: "#000000",
    });
    expect(vars["--background"]).toBe("#000000");
    expect(vars["--card"]).toBeUndefined();
  });
});

describe("isDarkColor", () => {
  it.each([
    ["#000000", true],
    ["#17212b", true],
    ["#ffffff", false],
    ["#efeff4", false],
    ["nonsense", false],
  ])("%s is dark: %s", (color, expected) => {
    expect(isDarkColor(color)).toBe(expected);
  });
});
