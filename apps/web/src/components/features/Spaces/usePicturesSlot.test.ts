import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { hasPicturesUp } from "./rollout";
import { getPicturesSlot } from "./topBar";
import usePicturesSlot from "./usePicturesSlot";

const phone = vi.hoisted(() => ({
  platform: "ios",
  isFullscreen: true,
  safeTop: 62,
}));
vi.mock("./rollout", () => ({ hasPicturesUp: vi.fn(() => true) }));
vi.mock("@telegram-apps/sdk-react", () => ({
  initData: { user: () => ({ id: 1 }) },
  useLaunchParams: () => ({ platform: phone.platform }),
  useSignal: <T>(signal: () => T) => signal(),
  viewport: {
    isFullscreen: () => phone.isFullscreen,
    safeAreaInsetTop: () => phone.safeTop,
  },
}));

const isOn = () => renderHook(() => usePicturesSlot()).result.current;

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("innerWidth", 402);
  Object.assign(phone, { platform: "ios", isFullscreen: true, safeTop: 62 });
});
afterEach(() => vi.unstubAllGlobals());

it("is there on an iPhone with a notch, for who has it", () => {
  expect(isOn()).toBe(true);
  expect(getPicturesSlot()).not.toBeNull();
  vi.mocked(hasPicturesUp).mockReturnValueOnce(false);
  expect(isOn()).toBe(false);
  expect(getPicturesSlot()).toBeNull();
});

it("is not on Android, nor while nothing is known", () => {
  phone.platform = "android";
  expect(isOn()).toBe(false);
  phone.platform = "ios";
  localStorage.clear();
  phone.isFullscreen = false;
  expect(isOn()).toBe(false);
});

it("is there at once the next time, before Telegram says it", () => {
  expect(isOn()).toBe(true);
  phone.isFullscreen = false;
  expect(isOn()).toBe(true);
});
