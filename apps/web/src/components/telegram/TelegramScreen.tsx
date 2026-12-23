import { themeParams, useSignal } from "@telegram-apps/sdk-react";
import { type ComponentProps, useEffect, useLayoutEffect } from "react";
import { Screen } from "@repo/ui/components/screen";
import { telegramThemeVars } from "@repo/ui/lib/telegram-theme";
import { cn } from "@repo/ui/lib/utils";

/**
 * A page built with @repo/ui, in the colors of the user's Telegram theme.
 *
 * The theme goes on <html>, because popups render outside the page. It is
 * removed on unmount, so pages still on telegram-ui are not affected.
 */
const TelegramScreen = ({
  className,
  ...props
}: ComponentProps<typeof Screen>) => {
  const colors = useSignal(themeParams.state);
  const isDark = useSignal(themeParams.isDark);

  useLayoutEffect(() => {
    const { classList, style } = document.documentElement;
    const vars = Object.entries({
      ...telegramThemeVars(colors),
      "--screen-title-color": "var(--foreground)",
    });
    classList.toggle("dark", isDark);
    for (const [name, value] of vars) style.setProperty(name, value);
    return () => {
      classList.remove("dark");
      for (const [name] of vars) style.removeProperty(name);
    };
  }, [colors, isDark]);

  // iOS only applies :active, the pressed look, when a touch listener exists.
  useEffect(() => {
    const noop = () => {};
    document.addEventListener("touchstart", noop, { passive: true });
    return () => document.removeEventListener("touchstart", noop);
  }, []);

  return <Screen className={cn("pb-8 pt-4", className)} {...props} />;
};

export default TelegramScreen;
