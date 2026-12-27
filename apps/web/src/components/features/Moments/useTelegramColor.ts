import { miniApp } from "@telegram-apps/sdk-react";
import { useEffect } from "react";
import { paintTelegram } from "@/utils/paintTelegram";

type Color = `#${string}`;
const isHex = (color: string): color is Color => color.startsWith("#");

/** Paints Telegram's own parts while `color` is there, then puts them back. */
export const useTelegramColor = (color: Color | undefined) => {
  useEffect(() => {
    if (!color) return;
    // Not the color of the theme: Wrapped, with its own, can be below it.
    const before = miniApp.headerColor();
    paintTelegram(color);
    return () => {
      if (isHex(before)) paintTelegram(before);
    };
  }, [color]);
};
