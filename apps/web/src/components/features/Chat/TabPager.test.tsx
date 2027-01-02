import {
  act,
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
  vi.useRealTimers();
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
  // First and in this order, because it only shows once while the app is open.
  describe("the hint", () => {
    const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    beforeEach(() => {
      vi.useFakeTimers();
      localStorage.clear();
      vi.stubGlobal("matchMedia", (query: string) => ({
        matches: query.includes("coarse"),
      }));
    });
    afterEach(() => void vi.unstubAllGlobals());

    it("lets the other side peek in, and stops under a finger", () => {
      const { queryByText, touch, onSwipe } = setup();
      wait(3000);
      expect(queryByText("List")).toBeNull();
      wait(700);
      wait(200);
      expect(queryByText("List")).not.toBeNull();
      const track = queryByText("List")?.parentElement as HTMLElement;
      expect(track.style.transform).toMatch(/translateX\(-\d/);
      act(() => touch("touchStart", 300, 10, 0));
      expect(track.style.transform).toBe("");
      touch("touchEnd", 300, 10, 20);
      wait(10_000);
      expect(queryByText("List")).toBeNull();
      expect(onSwipe).not.toHaveBeenCalled();
      expect(localStorage.getItem("lists-swipe-hints")).toBe("1");
    });

    it("does not come back during the same visit", () => {
      const { queryByText } = setup();
      wait(20_000);
      expect(queryByText("List")).toBeNull();
    });
  });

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
