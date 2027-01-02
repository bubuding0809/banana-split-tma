import { afterEach, expect, it } from "vitest";
import {
  foldRange,
  getPicturesSlot,
  rowWidth,
  setPicturesSlot,
} from "./topBar";

afterEach(() => void setPicturesSlot({ isOn: false, safeTop: 0, page: 0 }));

it("puts the pictures between Telegram's buttons only where they fit", () => {
  // The buttons are 77 px down, whether Telegram counts the camera in or not.
  for (const safeTop of [54, 59, 62]) {
    setPicturesSlot({ isOn: true, safeTop, page: 402 });
    expect(getPicturesSlot()).toEqual({ left: 96, top: 56 });
  }
  // The bar has a whole row, so nothing has to fold.
  expect(foldRange(402)).toBe(0);

  setPicturesSlot({ isOn: true, safeTop: 20, page: 375 });
  expect(getPicturesSlot()).toBeNull();
  setPicturesSlot({ isOn: true, safeTop: 62, page: 360 });
  expect(getPicturesSlot()).toBeNull();
  setPicturesSlot({ isOn: false, safeTop: 62, page: 402 });
  expect(getPicturesSlot()).toBeNull();
  expect(rowWidth(402)).toBe(201);
});
