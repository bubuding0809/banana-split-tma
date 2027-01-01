import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeTour from "./HomeTour";
import { isTouring, startTour } from "./tour";

const mocks = vi.hoisted(() => ({
  groups: [] as object[],
  chatId: undefined as string | undefined,
  navigate: vi.fn(),
}));
vi.mock("../useMyGroups", () => ({
  useMyGroups: () => ({ data: { groups: mocks.groups }, isPending: false }),
}));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useParams: () => ({ chatId: mocks.chatId }),
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
  prefersCalm: () => false,
}));
vi.mock("@repo/ui/telegram", () => ({
  scrollToTop: vi.fn(),
  useBackButton: vi.fn(),
}));
vi.mock("@telegram-apps/sdk-react", () => {
  const ifAvailable = vi.fn();
  return {
    hapticFeedback: {
      impactOccurred: { ifAvailable },
      notificationOccurred: { ifAvailable },
    },
    initData: { user: {} },
    useSignal: () => ({ id: 7 }),
  };
});

const page = () => (
  <>
    <div data-tour="groups">
      <button data-space="0" />
      <button data-space="1" />
    </div>
    <div data-tour="card" />
    <HomeTour />
  </>
);
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const tap = (name: RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("the walkthrough of the home screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 10, 100, 50)
    );
    mocks.navigate.mockReset();
    mocks.chatId = undefined;
    startTour();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("goes on when they did it, and never by itself", () => {
    mocks.groups = [{}, {}];
    const { rerender } = render(page());
    wait(10_000);
    expect(screen.getByText("Tap a group")).toBeTruthy();

    mocks.chatId = "-1";
    rerender(page());
    wait(1500);
    expect(screen.getByText("Now swipe")).toBeTruthy();
    wait(10_000);
    expect(screen.getByText("Now swipe")).toBeTruthy();

    mocks.chatId = "-2";
    rerender(page());
    wait(1500);
    expect(screen.getByText("Too many debts?")).toBeTruthy();
    expect(mocks.navigate).toHaveBeenCalledWith(
      expect.objectContaining({ to: "/chat" })
    );
  });

  it("plays only the games for who has no groups", () => {
    mocks.groups = [];
    render(page());
    tap(/^Combine/);
    wait(2000);
    tap(/^Send/);
    wait(1200);
    expect(isTouring()).toBe(true);
    tap(/^Connect/);
    expect(isTouring()).toBe(false);
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ params: { chatId: "7" } })
    );
  });

  it("can be skipped", () => {
    mocks.groups = [{}];
    render(page());
    tap(/^Skip/);
    expect(isTouring()).toBe(false);
  });
});
