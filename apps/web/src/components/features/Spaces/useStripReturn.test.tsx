import { cleanup, fireEvent, render } from "@testing-library/react";
import { useRef } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import useStripReturn from "./useStripReturn";

const Strip = () => {
  const ref = useRef<HTMLElement>(null);
  useStripReturn(ref);
  return (
    <>
      <nav ref={ref} data-testid="strip">
        <a data-here data-testid="here" href="#here" />
      </nav>
      <div data-testid="list" />
    </>
  );
};

const rect = (left: number, right: number) => () =>
  ({ left, right }) as DOMRect;

/** The strip is 400 wide, and the current picture starts at `left`. */
const setup = (left: number) => {
  const { getByTestId } = render(<Strip />);
  const strip = getByTestId("strip");
  strip.scrollTo = vi.fn();
  strip.getBoundingClientRect = rect(0, 400);
  getByTestId("here").getBoundingClientRect = rect(left, left + 74);
  return { strip, list: getByTestId("list"), glide: strip.scrollTo };
};

describe("useStripReturn", () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("goes back some time after the last scroll", () => {
    const { strip, glide } = setup(-500);
    fireEvent.scroll(strip);
    vi.advanceTimersByTime(3000);
    fireEvent.scroll(strip);
    vi.advanceTimersByTime(3000);
    expect(glide).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(glide).toHaveBeenCalledTimes(1);
  });

  it("stays while a finger is on it", () => {
    const { strip, glide } = setup(-500);
    fireEvent.pointerDown(strip, { pointerType: "touch" });
    fireEvent.scroll(strip);
    fireEvent.pointerUp(strip, { pointerType: "touch" });
    vi.advanceTimersByTime(20_000);
    expect(glide).not.toHaveBeenCalled();
    fireEvent.touchEnd(strip);
    vi.advanceTimersByTime(4000);
    expect(glide).toHaveBeenCalledTimes(1);
  });

  it("goes back at once when something else is touched", () => {
    const { strip, list, glide } = setup(-500);
    fireEvent.scroll(strip);
    fireEvent.pointerDown(list);
    expect(glide).toHaveBeenCalledTimes(1);
  });

  it("does not move while the picture can be seen", () => {
    const { strip, list, glide } = setup(20);
    fireEvent.scroll(strip);
    vi.advanceTimersByTime(20_000);
    fireEvent.pointerDown(list);
    expect(glide).not.toHaveBeenCalled();
  });
});
