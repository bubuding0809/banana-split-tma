import { miniApp } from "@telegram-apps/sdk-react";

type Color = `#${string}`;

/** Telegram then draws the clock and its own buttons in a color that suits. */
export const paintTelegram = (color: Color) => {
  if (
    miniApp.setHeaderColor.isAvailable() &&
    miniApp.setHeaderColor.supports.rgb()
  )
    miniApp.setHeaderColor(color);
  miniApp.setBackgroundColor.ifAvailable(color);
  miniApp.setBottomBarColor.ifAvailable(color);
};
