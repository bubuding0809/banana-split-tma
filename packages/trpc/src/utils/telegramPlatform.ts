const PLATFORMS = new Set([
  "android",
  "android_x",
  "ios",
  "macos",
  "tdesktop",
  "unigram",
  "web",
  "weba",
  "webk",
]);

/**
 * The `x-telegram-platform` header, made safe to log. The client states it and
 * nothing signs it, so it is for usage counts only, never for access.
 */
export function telegramPlatform(
  header: string | string[] | undefined
): string {
  const value = Array.isArray(header) ? header[0] : header;
  if (value === undefined) return "unknown";
  return PLATFORMS.has(value) ? value : "other";
}
