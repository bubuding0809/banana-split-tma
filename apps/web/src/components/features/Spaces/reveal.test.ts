import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { finishReveal, revealHere, revealNext } from "./reveal";

const finish = vi.fn();
const animate = vi.fn(() => ({ finish, currentTime: 0 }));
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  Object.assign(Element.prototype, { animate });
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(Element.prototype, "animate");
});

const card = () => {
  const amounts = document.createElement("div");
  amounts.innerHTML = "<i data-digit>3</i>";
  return amounts;
};
const wheelOf = (amounts: Element) =>
  amounts.querySelector<HTMLElement>("[data-digit]")?.dataset.wheel;

it("brings the amounts into focus once, for the card someone settles on", () => {
  // The first page opens with its number.
  const first = card();
  revealHere(first, -1);
  expect(animate).not.toHaveBeenCalled();

  const next = card();
  revealNext(next, -2);
  expect(next.style.filter).toBe("none");
  expect(wheelOf(next)).toBe("9\n0\n1\n2");
  expect(animate).toHaveBeenCalledTimes(2);
  revealNext(next, -2);
  expect(animate).toHaveBeenCalledTimes(2);

  // A new swipe does not wait.
  finishReveal();
  expect(finish).toHaveBeenCalledTimes(2);

  // Its own page goes on with it, and back from the settings it stays still.
  revealHere(card(), -2);
  expect(animate).toHaveBeenCalledTimes(4);
  vi.spyOn(performance, "now").mockReturnValue(performance.now() + 5000);
  revealHere(card(), -2);
  expect(animate).toHaveBeenCalledTimes(4);
});
