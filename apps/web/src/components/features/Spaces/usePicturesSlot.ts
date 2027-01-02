import {
  initData,
  useLaunchParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import { hasPicturesUp } from "./rollout";
import { setPicturesSlot } from "./topBar";

const KEY = "safe-top";

/** As it was the last time, until Telegram says it. The page stays the same. */
const lastSafeTop = () => {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
};

/**
 * Finds out if the pictures can go between Telegram's buttons. The pages below
 * ask for it only once, so they start again when this changes.
 */
const usePicturesSlot = () => {
  const userId = useSignal(initData.user)?.id ?? 0;
  const isFull = useSignal(viewport.isFullscreen);
  const inset = useSignal(viewport.safeAreaInsetTop);
  const isIPhone = useLaunchParams().platform === "ios";
  const known = isFull ? inset : 0;
  if (known && known !== lastSafeTop())
    try {
      localStorage.setItem(KEY, String(known));
    } catch {
      // It is asked again the next time.
    }
  return !!setPicturesSlot({
    isOn: isIPhone && hasPicturesUp(userId),
    safeTop: known || lastSafeTop(),
    page: innerWidth,
  });
};

export default usePicturesSlot;
