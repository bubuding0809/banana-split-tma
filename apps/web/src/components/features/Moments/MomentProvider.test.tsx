import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MomentProvider from "./MomentProvider";
import { useMoment } from "./useMoment";

const { paint } = vi.hoisted(() => ({ paint: vi.fn() }));
vi.mock("@/utils/paintTelegram", () => ({ paintTelegram: paint }));
vi.mock("@telegram-apps/sdk-react", () => ({
  miniApp: { headerColor: () => "#efeff4" },
  viewport: { isFullscreen: () => false },
  useSignal: (signal: () => unknown) => signal(),
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
  preloadBanana: vi.fn(),
}));

const Page = () => {
  const showMoment = useMoment("square");
  return (
    <button
      onClick={() =>
        showMoment({ name: "square", note: ["You and Alex", "SGD 12.50"] })
      }
    >
      Settle
    </button>
  );
};
const open = () => {
  render(
    <MomentProvider>
      <Page />
    </MomentProvider>
  );
  fireEvent.click(screen.getByText("Settle"));
};
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("says what happened, goes by itself and gives the colors back", () => {
  open();
  expect(screen.getByRole("status").textContent).toBe(
    "All square! You and Alex SGD 12.50"
  );
  expect(paint).toHaveBeenLastCalledWith("#ff5a3c");
  wait(2800);
  wait(200);
  expect(screen.queryByRole("status")).toBeNull();
  expect(paint).toHaveBeenLastCalledWith("#efeff4");
});

it("goes at a tap", () => {
  open();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  wait(200);
  expect(screen.queryByRole("status")).toBeNull();
});
