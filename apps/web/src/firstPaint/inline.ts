/**
 * Runs inside index.html, before any other code has loaded. Without it the
 * page is white until React has started. Keep it small, and never let it throw.
 */
import { platformLook } from "@repo/ui/lib/platform";
import { isDarkColor, telegramThemeVars } from "@repo/ui/lib/telegram-theme";
import { catchEarlyTap } from "./earlyTap";
import { groupOutline } from "./groupOutline";
import { isPhone, opensGroup } from "./launch";

const camel = (name: string) =>
  name.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** Until React has drawn a screen. Its first render is still empty. */
const showUntilReady = (outline: string) => {
  const root = document.getElementById("root");
  if (!root) return false;
  root.insertAdjacentHTML("afterend", outline);
  const shown = root.nextElementSibling;
  shown?.addEventListener("click", (event) => catchEarlyTap(event.target));
  const remove = () => {
    observer.disconnect();
    shown?.remove();
  };
  let giveUp: ReturnType<typeof setTimeout> | undefined;
  const observer = new MutationObserver(() => {
    if (root.querySelector("[data-slot=screen]")) return remove();
    // Something else is there, like an error, and must not stay covered.
    giveUp ??= setTimeout(remove, 3000);
  });
  observer.observe(root, { childList: true, subtree: true });
  return true;
};

/** Returns whether there is something to see. */
export const paintFirst = (): boolean => {
  try {
    const launch = new URLSearchParams(location.hash.slice(1));
    const platform = launch.get("tgWebAppPlatform");
    if (!platform || !/^\/(home|chat)/.test(location.pathname)) return false;

    const look = platformLook(platform);
    const html = document.documentElement;
    if (look === "android") html.dataset.platform = look;
    const theme = JSON.parse(
      launch.get("tgWebAppThemeParams") ?? "{}"
    ) as Record<string, string>;
    const colors = Object.fromEntries(
      Object.entries(theme).map(([name, color]) => [camel(name), color])
    );
    html.classList.toggle("dark", isDarkColor(colors.bgColor ?? ""));
    for (const [name, color] of Object.entries(telegramThemeVars(colors, look)))
      html.style.setProperty(name, color);
    document.body.style.backgroundColor = "var(--background)";

    const startParam =
      launch.get("tgWebAppStartParam") ??
      new URLSearchParams(location.search).get("tgWebAppStartParam") ??
      new URLSearchParams(launch.get("tgWebAppData") ?? "").get("start_param");
    if (location.pathname !== "/home" || !opensGroup(startParam)) return false;
    return showUntilReady(groupOutline(isPhone(platform)));
  } catch {
    // The app itself still opens.
    return false;
  }
};
