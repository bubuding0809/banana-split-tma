import { vi } from "vitest";

/**
 * Stands in for the Telegram SDK:
 * `vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"))`
 */
export const me = { id: 1, firstName: "Robin", username: "robin" };

/** Can be called directly, or through `.ifAvailable`. */
const method = <Args extends unknown[], Result>(
  run: (...args: Args) => Result
) => Object.assign(vi.fn(run), { ifAvailable: vi.fn(run) });
const nothing = () => method(() => {});

interface ButtonParams {
  text?: string;
  isVisible?: boolean;
  isEnabled?: boolean;
  isLoaderVisible?: boolean;
}

const createButton = () => {
  const listeners = new Set<() => void>();
  let params: ButtonParams = {};
  const off = (listener: () => void) => void listeners.delete(listener);
  return {
    get params() {
      return params;
    },
    isMounted: vi.fn(() => true),
    mount: nothing(),
    isVisible: () => params.isVisible ?? false,
    show: method(() => {
      params.isVisible = true;
    }),
    hide: method(() => {
      params.isVisible = false;
    }),
    setParams: method((next: ButtonParams) => {
      params = { ...params, ...next };
    }),
    onClick: method((listener: () => void) => {
      listeners.add(listener);
      return () => off(listener);
    }),
    offClick: method(off),
    /** What the user does. Telegram ignores taps on a disabled button. */
    tap: () => {
      if (!params.isVisible || params.isEnabled === false)
        throw new Error("This button cannot be tapped");
      [...listeners].forEach((listener) => listener());
    },
    reset: () => {
      listeners.clear();
      params = {};
    },
  };
};

export const mainButton = createButton();
export const secondaryButton = createButton();
export const backButton = createButton();

export const hapticFeedback = {
  impactOccurred: nothing(),
  notificationOccurred: nothing(),
  selectionChanged: nothing(),
};
export const closingBehavior = {
  isMounted: () => true,
  mount: nothing(),
  enableConfirmation: nothing(),
  disableConfirmation: nothing(),
};
export const swipeBehavior = {
  isMounted: () => true,
  mount: nothing(),
  disableVertical: nothing(),
  enableVertical: nothing(),
};

export const themeParams = {
  state: () => ({}),
  isDark: () => false,
  buttonColor: () => "#0088ff",
  buttonTextColor: () => "#ffffff",
  destructiveTextColor: () => "#ff3b30",
  sectionBackgroundColor: () => "#ffffff",
  secondaryBackgroundColor: () => "#efeff4",
};
export const viewport = {
  isFullscreen: () => false,
  safeAreaInsetTop: () => 0,
};
export const initData = { user: () => me };
export const initDataRaw = () => undefined;
export const useSignal = <T>(signal: () => T) => signal();
export const useLaunchParams = () => ({ platform: "ios" });
