import type { Look } from "./platform";

/**
 * The colors Telegram gives a Mini App. Accepts `themeParams.state` from
 * `@telegram-apps/sdk-react`, without depending on the SDK.
 */
export interface TelegramThemeColors {
  accentTextColor?: string;
  bgColor?: string;
  buttonColor?: string;
  buttonTextColor?: string;
  destructiveTextColor?: string;
  hintColor?: string;
  secondaryBgColor?: string;
  sectionBgColor?: string;
  sectionHeaderTextColor?: string;
  sectionSeparatorColor?: string;
  subtitleTextColor?: string;
  textColor?: string;
  // The SDK's single-color signals spell these three differently.
  backgroundColor?: string;
  secondaryBackgroundColor?: string;
  sectionBackgroundColor?: string;
}

const HEX = /^#[0-9a-f]{6}$/i;

const luminance = (hex: string) => {
  const channel = (start: number) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
};

export const isDarkColor = (hex: string) =>
  HEX.test(hex) && luminance(hex) < 0.18;

/**
 * CSS variables for the user's Telegram theme. Set them on the element that
 * has the `dark` class. A missing or malformed color is left out, so the
 * native default from globals.css applies.
 */
export const telegramThemeVars = (
  colors: TelegramThemeColors,
  look: Look = "ios"
): Record<string, string> => {
  const vars: Record<string, string> = {};
  const set = (name: string, ...candidates: (string | undefined)[]) => {
    const color = candidates.find((value) => value && HEX.test(value));
    if (color) vars[name] = color;
    return color;
  };

  const page = colors.bgColor ?? colors.backgroundColor;
  const background = set(
    "--background",
    colors.secondaryBgColor ?? colors.secondaryBackgroundColor,
    page
  );
  const card = set(
    "--card",
    colors.sectionBgColor ?? colors.sectionBackgroundColor,
    page
  );
  // Some themes send one color for both. Cards would vanish into the page.
  if (background && card && background.toLowerCase() === card.toLowerCase())
    delete vars["--card"];

  const text = set("--foreground", colors.textColor);
  set("--muted-foreground", colors.subtitleTextColor, colors.hintColor);
  set("--primary", colors.buttonColor, colors.accentTextColor);
  set("--primary-foreground", colors.buttonTextColor);
  set("--destructive", colors.destructiveTextColor);
  set("--border", colors.sectionSeparatorColor);
  set(
    "--section-label",
    colors.sectionHeaderTextColor,
    look === "android" ? colors.accentTextColor : undefined,
    colors.hintColor
  );

  if (vars["--background"]) vars["--drawer"] = vars["--background"];
  const surface = vars["--card"];
  if (surface && text) {
    // Telegram has no color for these, so they are tints of the card.
    const tint = (percent: number) =>
      `color-mix(in srgb, ${text} ${percent}%, ${surface})`;
    vars["--press"] = tint(10);
    vars["--muted"] = tint(13);
    vars["--chevron"] = tint(28);
    vars["--popover"] = `color-mix(in srgb, ${surface} 86%, transparent)`;
    vars["--glass"] = `color-mix(in srgb, ${surface} 72%, transparent)`;
  }
  return vars;
};
