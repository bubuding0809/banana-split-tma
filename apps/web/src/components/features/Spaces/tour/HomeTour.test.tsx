import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeTour from "./HomeTour";
import { getHint, isTouring, startTour } from "./tour";

const mocks = vi.hoisted(() => ({
  path: "/chat",
}));
vi.mock("../useMyGroups", () => ({
  useMyGroups: () => ({ isPending: false }),
}));
vi.mock("../CardShape", () => ({ wantsCalm: () => true }));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: mocks.path }),
}));

interface Has {
  groups?: boolean;
  combine?: boolean;
}
const page = ({ groups = true, combine = true }: Has) => (
  <>
    <div data-tour="groups">
      <button data-space="0" />
      {groups && <button data-space="-1" />}
    </div>
    <div data-tour="card">
      <button data-tour="settings" />
    </div>
    {combine && <button data-tour="combine">Combine</button>}
    <button data-tour="apps" />
    <HomeTour />
  </>
);
/** Opens the walkthrough, and gives a way to get to other pages. */
const start = (has: Has = {}) => {
  const { rerender } = render(page(has));
  const wait = () => act(() => vi.advanceTimersByTime(1000));
  wait();
  return (path: string) => {
    mocks.path = path;
    rerender(page(has));
    wait();
  };
};
const words = () => screen.queryByRole("status")?.textContent;

describe("the hints on the home screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 100, 100, 50)
    );
    mocks.path = "/chat";
    startTour();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("go on when they did it", () => {
    const open = start();
    expect(words()).toBe("Tap to open");
    open("/chat/-1");
    expect(words()).toBe("Swipe to switch");
    open("/chat/-2");
    expect(words()).toBe("Everything together");
    open("/chat");
    expect(words()).toBe("One debt per friend");
    expect(getHint()).toBe("combine");
    fireEvent.click(screen.getByRole("button", { name: "Combine" }));
    act(() => vi.advanceTimersByTime(1000));
    expect(words()).toContain("ChatGPT");
    open("/chat/7/settings");
    expect(words()).toBe("Here");
    open("/chat/7/settings/apps");
    expect(isTouring()).toBe(false);
  });

  it("wait while they do something else", () => {
    const open = start();
    open("/chat/-1/add-expense");
    expect(words()).toBeUndefined();
    open("/chat");
    expect(words()).toBe("Tap to open");
  });

  it("leave out what is not there", () => {
    start({ groups: false, combine: false });
    expect(words()).toContain("ChatGPT");
  });

  it("can be put away", () => {
    start();
    fireEvent.click(screen.getByRole("button", { name: "Hide hints" }));
    expect(isTouring()).toBe(false);
  });
});
