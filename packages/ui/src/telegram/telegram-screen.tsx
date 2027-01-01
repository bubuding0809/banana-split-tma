import { themeParams, useSignal, viewport } from "@telegram-apps/sdk-react";
import { type ComponentProps, useEffect, useLayoutEffect, useRef } from "react";
import { Screen } from "@repo/ui/components/screen";
import { getLook } from "@repo/ui/lib/platform";
import { telegramThemeVars } from "@repo/ui/lib/telegram-theme";
import { cn } from "@repo/ui/lib/utils";
import { scrollToTop } from "./scroll-to-top";

/**
 * A page in the colors of the user's Telegram theme.
 *
 * The theme goes on <html>, because popups render outside the page. It is
 * removed on unmount, so pages built with something else are not affected.
 */
export const TelegramScreen = ({
  keepScroll = false,
  className,
  children,
  ...props
}: ComponentProps<typeof Screen> & {
  /** Opens where the last page was scrolled to, for a page people return to. */
  keepScroll?: boolean;
}) => {
  const colors = useSignal(themeParams.state);
  const isDark = useSignal(themeParams.isDark);
  const isFullscreen = useSignal(viewport.isFullscreen);

  useLayoutEffect(() => {
    const { classList, style } = document.documentElement;
    const vars = Object.entries(telegramThemeVars(colors, getLook()));
    classList.toggle("dark", isDark);
    for (const [name, value] of vars) style.setProperty(name, value);
    return () => {
      classList.remove("dark");
      for (const [name] of vars) style.removeProperty(name);
    };
  }, [colors, isDark]);

  // Keeps snackbars and tall menus clear of Telegram's buttons.
  useLayoutEffect(() => {
    if (!isFullscreen) return;
    const { style } = document.documentElement;
    style.setProperty("--inset-top", "96px");
    return () => {
      style.removeProperty("--inset-top");
    };
  }, [isFullscreen]);

  // Pages often share one scroller, so a page would open halfway down.
  const startAtTop = useRef(!keepScroll);
  const top = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (startAtTop.current) scrollToTop(top.current);
  }, []);

  // iOS only applies :active, the pressed look, when a touch listener exists.
  useEffect(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);

  return (
    // No minimum height: with a header above it, a short page would scroll.
    <Screen className={cn("min-h-0 pb-8 pt-4", className)} {...props}>
      <div ref={top} hidden />
      {/* In full screen the page scrolls under the clock and Telegram's buttons. */}
      {isFullscreen && (
        <div
          aria-hidden
          className="from-background in-data-lit:opacity-0 pointer-events-none fixed inset-x-0 top-0 z-10 h-24 bg-gradient-to-b from-75% to-transparent"
        />
      )}
      {children}
    </Screen>
  );
};
