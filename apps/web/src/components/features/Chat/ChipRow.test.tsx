import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ChipRow from "./ChipRow";

afterEach(cleanup);

const isLineHidden = () =>
  screen.getByRole("separator").className.includes("opacity-0");
const scroll = (element: HTMLElement, top: number) => {
  element.scrollTop = top;
  fireEvent.scroll(element);
};

describe("ChipRow", () => {
  it.each(["the tab", "a list in the tab"])(
    "has a line only while %s is scrolled",
    (name) => {
      render(
        <div data-slot="tab-pane" data-testid="the tab">
          <ChipRow>
            <div data-testid="chips" />
          </ChipRow>
          <div data-testid="a list in the tab" />
        </div>
      );
      expect(isLineHidden()).toBe(true);
      scroll(screen.getByTestId(name), 40);
      expect(isLineHidden()).toBe(false);
      // Sideways, through the chips.
      scroll(screen.getByTestId("chips"), 0);
      expect(isLineHidden()).toBe(false);
      scroll(screen.getByTestId(name), 0);
      expect(isLineHidden()).toBe(true);
    }
  );

  it("fades the chips at the pinned button only once they go under it", () => {
    render(
      <div data-slot="tab-pane">
        <ChipRow>
          <div data-testid="chips" />
        </ChipRow>
      </div>
    );
    const chips = screen.getByTestId("chips");
    const isSlid = () => !!chips.closest("[data-slid]");
    const slide = (left: number) => {
      chips.scrollLeft = left;
      fireEvent.scroll(chips);
    };
    expect(isSlid()).toBe(false);
    slide(40);
    expect(isSlid()).toBe(true);
    slide(0);
    expect(isSlid()).toBe(false);
  });
});
