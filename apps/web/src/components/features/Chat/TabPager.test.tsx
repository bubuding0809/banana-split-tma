import {
  cleanup,
  createEvent,
  fireEvent,
  render,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TabPager from "./TabPager";

const WIDTH = 400;
beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(WIDTH);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const setup = () => {
  const onSwipe = vi.fn();
  const view = render(
    <TabPager
      space={0}
      side="left"
      onSwipe={onSwipe}
      left="Balances"
      right="List"
    />
  );
  const row = view.getByText("Balances");
  const touch = (
    type: "touchStart" | "touchMove" | "touchEnd",
    x: number,
    y: number,
    time: number
  ) => {
    const event = createEvent[type](row, {
      touches: type === "touchEnd" ? [] : [{ clientX: x, clientY: y }],
    });
    Object.defineProperty(event, "timeStamp", { value: time });
    fireEvent(row, event);
  };
  return { ...view, onSwipe, touch };
};

describe("TabPager", () => {
  it("only has the other side while it moves", () => {
    const { queryByText, touch } = setup();
    expect(queryByText("List")).toBeNull();
    touch("touchStart", 300, 10, 0);
    touch("touchMove", 250, 10, 20);
    expect(queryByText("List")).not.toBeNull();
  });

  it("goes to the other side after a long or a fast swipe", () => {
    const { onSwipe, touch } = setup();
    touch("touchStart", 300, 10, 0);
    touch("touchMove", 50, 10, 1000);
    touch("touchEnd", 50, 10, 1200);
    expect(onSwipe).toHaveBeenLastCalledWith("right");
    touch("touchStart", 300, 10, 2000);
    touch("touchMove", 240, 10, 2050);
    touch("touchEnd", 240, 10, 2060);
    expect(onSwipe).toHaveBeenCalledTimes(2);
  });

  it("stays for a short slow swipe, and for scrolling", () => {
    const { onSwipe, touch } = setup();
    touch("touchStart", 300, 10, 0);
    touch("touchMove", 220, 10, 1000);
    touch("touchEnd", 220, 10, 1200);
    touch("touchStart", 300, 10, 2000);
    touch("touchMove", 290, 90, 2050);
    touch("touchMove", 20, 190, 2100);
    touch("touchEnd", 20, 190, 2110);
    expect(onSwipe).not.toHaveBeenCalled();
  });
});
