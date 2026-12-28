import { retrieveLaunchParams } from "@telegram-apps/sdk-react";
import { platformLook, setLook } from "@repo/ui/lib/platform";

const readPlatform = () => {
  // Lets the Android look be tested without an Android phone.
  if (import.meta.env.DEV) {
    const forced = new URLSearchParams(location.search).get("look");
    if (forced) return forced;
  }
  try {
    return retrieveLaunchParams().platform;
  } catch {
    // Not inside Telegram, like the homepage.
    return undefined;
  }
};

/** Android look for Telegram for Android. Call it before the first render. */
export const applyLook = () => setLook(platformLook(readPlatform()));
