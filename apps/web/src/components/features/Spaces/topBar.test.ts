import { afterEach, expect, it } from "vitest";
import {
  foldRange,
  getPicturesSlot,
  getSlot,
  rowWidth,
  scaleAt,
  setSlotFor,
} from "./topBar";

afterEach(() => setSlotFor({ isOn: false, safeTop: 0, page: 0 }));

it("puts the bar between Telegram's buttons only where it fits", () => {
  setSlotFor({ isOn: true, safeTop: 62, page: 402 });
  // From 96 to 306 px, and 77 px down, which is where the buttons are.
  expect(getSlot()).toEqual({ x: 80, y: -44, width: 210 });
  expect(rowWidth(402) * scaleAt(1)).toBe(210);
  // The pictures have a row of their own, so nothing has to fold.
  expect(foldRange(402)).toBe(0);

  setSlotFor({ isOn: true, safeTop: 20, page: 375 });
  expect(getSlot()).toBeNull();
  setSlotFor({ isOn: true, safeTop: 62, page: 360 });
  expect(getSlot()).toBeNull();
  setSlotFor({ isOn: false, safeTop: 62, page: 402 });
  expect(getSlot()).toBeNull();
  expect(rowWidth(402)).toBe(201);
});

it("can put the pictures there instead, over a whole row for the bar", () => {
  setSlotFor({ isOn: true, forPictures: true, safeTop: 62, page: 402 });
  expect(getPicturesSlot()).toEqual({ left: 96, top: 56 });
  expect(getSlot()).toBeNull();
  expect(foldRange(402)).toBe(0);
  setSlotFor({ isOn: true, forPictures: true, safeTop: 20, page: 375 });
  expect(getPicturesSlot()).toBeNull();
});
