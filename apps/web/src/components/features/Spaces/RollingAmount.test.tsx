import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import RollingAmount, { stopRoll } from "./RollingAmount";

afterEach(() => vi.restoreAllMocks());

it("rolls each digit into place once, and stops for a new swipe", () => {
  const cancel = vi.fn();
  const animate = vi.fn(() => ({ cancel, finished: new Promise(() => {}) }));
  Object.assign(Element.prototype, { animate });
  const show = (
    net: number,
    text: string,
    wasSeen: boolean,
    isPreview = false
  ) =>
    render(<RollingAmount {...{ net, text, wasSeen, isPreview }} />).container;
  const wheels = (page: Element) =>
    [...page.querySelectorAll<HTMLElement>("[data-digit]")].map((digit) =>
      digit.dataset.wheel?.replace(/\n/g, "")
    );

  show(1, "+1.00", false);
  expect(animate).not.toHaveBeenCalled();
  show(9, "+9.00", false, true);
  expect(animate).not.toHaveBeenCalled();

  // Tapped: from the last total. Swiped in: from its own, without a jump.
  expect(wheels(show(5, "+5.00", false))).toEqual(["1234", "0789", "0789"]);
  expect(wheels(show(8, "+8.00", true))).toEqual(["8567", "0789", "0789"]);
  stopRoll();
  expect(cancel).toHaveBeenCalled();
  Reflect.deleteProperty(Element.prototype, "animate");
});
