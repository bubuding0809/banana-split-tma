import { useRef } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { foldRange, getFold, getSlim } from "./topBar";
import useSheetDock from "./useSheetDock";

/** Where the end of the card is on the screen. */
let top = 300;

beforeEach(() => {
  top = 300;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, top, 400, 600)
  );
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(160);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Page = () => {
  const ref = useRef<HTMLElement>(null);
  useSheetDock(ref);
  return (
    <div data-testid="page">
      <div data-slot="bar-light">
        <div data-slot="strip-light" data-testid="light" />
      </div>
      <div data-slot="row-strip" data-testid="row">
        <nav />
      </div>
      <div data-slot="card-scroller" data-testid="deck">
        <section data-testid="card" />
      </div>
      <div data-slot="card-end" />
      <section ref={ref} data-testid="sheet">
        <div data-testid="list" />
      </section>
    </div>
  );
};
const scrollTo = (next: number, where = "page") => {
  top = next;
  fireEvent.scroll(screen.getByTestId(where));
};

it("turns the card into a bar that the sheet joins, and back again", () => {
  render(<Page />);
  const { style } = screen.getByTestId("sheet");
  const light = screen.getByTestId("light").style;
  const deck = screen.getByTestId("deck");
  const now = () => [getSlim(), style.borderTopLeftRadius, light.opacity];
  expect(now()).toEqual([0, "28px", "0"]);

  // The card is 160 px high, and its end is now at the end of the bar.
  scrollTo(160);
  expect(now()).toEqual([1, "0px", "1"]);
  expect(deck.hasAttribute("data-slim")).toBe(true);

  // The list in the sheet scrolls by itself.
  scrollTo(300, "list");
  expect(getSlim()).toBe(1);
  scrollTo(300);
  expect(now()).toEqual([0, "28px", "0"]);
  expect(deck.hasAttribute("data-slim")).toBe(false);
});

it("folds the bar as far as the pictures beside it scrolled", () => {
  render(<Page />);
  scrollTo(160);
  const pictures = screen.getByTestId("row").querySelector("nav")!;
  const swipeTo = (left: number) => {
    pictures.scrollLeft = left;
    fireEvent.scroll(pictures);
    return getFold();
  };
  const range = foldRange(innerWidth);
  expect(swipeTo(range / 2)).toBe(0.5);
  expect(screen.getByTestId("card").style.getPropertyValue("--fold")).toBe(
    "0.5"
  );
  expect(swipeTo(range * 3)).toBe(1);
  expect(swipeTo(0)).toBe(0);
});

it("is never seen over the bar when it is pulled past its place", () => {
  render(<Page />);
  const { style } = screen.getByTestId("sheet");
  scrollTo(130);
  expect(style.clipPath).toBe("inset(30px 0 0)");
  scrollTo(160);
  expect(style.clipPath).toBe("");
});

it("rests only as a whole card or as a bar", () => {
  vi.useFakeTimers();
  render(<Page />);
  const page = screen.getByTestId("page");
  const goTo = vi.fn();
  page.scrollTo = goTo;
  /** Where it goes from there. The bar is there after 140 px. */
  const restAt = (scrolled: number) => {
    goTo.mockClear();
    page.scrollTop = scrolled;
    scrollTo(300 - scrolled);
    vi.advanceTimersByTime(200);
    return goTo.mock.calls.map(([{ top }]) => top);
  };
  expect(restAt(60)).toEqual([140]);
  expect(restAt(140)).toEqual([]);
  expect(restAt(100)).toEqual([0]);
  expect(restAt(0)).toEqual([]);

  fireEvent.touchStart(page, { touches: [{}] });
  expect(restAt(60)).toEqual([]);
  vi.useRealTimers();
});
