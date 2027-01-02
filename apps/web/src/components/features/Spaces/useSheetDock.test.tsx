import { useRef } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import useSheetDock from "./useSheetDock";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const Page = () => {
  const ref = useRef<HTMLElement>(null);
  useSheetDock(ref);
  return (
    <div data-testid="page">
      <div data-slot="small-strip">
        <div data-slot="strip-light" data-testid="light" />
      </div>
      <section ref={ref} data-testid="sheet">
        <div data-testid="list" />
      </section>
    </div>
  );
};

it("gets flat as it reaches the strip, and round again on the way back", () => {
  let top = 300;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(
    () => new DOMRect(0, top, 400, 600)
  );
  render(<Page />);
  const { style } = screen.getByTestId("sheet");
  const light = screen.getByTestId("light").style;
  const scrollTo = (next: number, where = "page") => {
    top = next;
    fireEvent.scroll(screen.getByTestId(where));
  };
  expect([style.borderTopLeftRadius, light.opacity]).toEqual(["28px", "0"]);
  scrollTo(32);
  expect([style.borderTopLeftRadius, light.opacity]).toEqual(["14px", "0.5"]);
  scrollTo(0);
  expect([style.borderTopLeftRadius, light.opacity]).toEqual(["0px", "1"]);
  // The list in the sheet scrolls by itself.
  scrollTo(300, "list");
  expect(light.opacity).toBe("1");
  scrollTo(300);
  expect([style.borderTopLeftRadius, light.opacity]).toEqual(["28px", "0"]);
});
