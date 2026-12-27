import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MomentProvider from "./MomentProvider";
import { useLanding } from "./useMoment";

vi.mock("@/utils/paintTelegram", () => ({ paintTelegram: vi.fn() }));
vi.mock("@telegram-apps/sdk-react", async () => ({
  ...(await import("@/test/telegramSdk")),
  miniApp: { headerColor: () => "#efeff4" },
  viewport: { isFullscreen: () => false },
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
  preloadBanana: vi.fn(),
  prefersCalm: () => false,
}));

const onCovered = vi.fn();
const animate = vi.fn();
const Page = ({ shown }: { shown: boolean }) => {
  const { land, landingId, missLanding } = useLanding();
  return (
    <>
      <button
        onClick={() =>
          land({
            id: "ramen",
            name: "added",
            date: new Date(2026, 11, 5),
            emoji: "🍜",
            title: "Ramen",
            description: "Split 3 ways",
            amount: "SGD 30.00",
            onCovered,
          })
        }
      >
        Save
      </button>
      <button onClick={missLanding}>Filter</button>
      <p>Landing: {landingId ?? "none"}</p>
      {shown && (
        <div data-index={0}>
          <div data-transaction-id="ramen">Row</div>
        </div>
      )}
    </>
  );
};
const page = (shown: boolean) => (
  <MomentProvider>
    <Page shown={shown} />
  </MomentProvider>
);
const save = (shown: boolean) => {
  const view = render(page(shown));
  fireEvent.click(screen.getByText("Save"));
  return view;
};
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      "setTimeout",
      "clearTimeout",
      "requestAnimationFrame",
      "cancelAnimationFrame",
      "performance",
    ],
  });
  // Not in jsdom.
  Element.prototype.animate = animate;
  vi.stubGlobal("CSS", { escape: (text: string) => text });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("goes to the list once the page is covered, and lands in the row", () => {
  save(true);
  expect(screen.getByRole("status").textContent).toBe(
    "On the tab! Ramen SGD 30.00"
  );
  expect(screen.getByText("Landing: ramen")).toBeDefined();
  expect(onCovered).not.toHaveBeenCalled();
  wait(320);
  expect(onCovered).toHaveBeenCalledOnce();
  wait(1500);
  // The copy that flies into the row.
  expect(screen.getAllByText("Row")).toHaveLength(2);
  wait(600);
  expect(screen.queryByRole("status")).toBeNull();
  expect(screen.getAllByText("Row")).toHaveLength(1);
  expect(screen.getByText("Landing: none")).toBeDefined();
});

it("lands sooner at a tap", () => {
  save(true);
  wait(100);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  wait(1100);
  expect(onCovered).toHaveBeenCalledOnce();
  expect(screen.queryByRole("status")).toBeNull();
});

it("waits for a slow list", () => {
  const { rerender } = save(false);
  wait(3000);
  expect(screen.getByRole("status")).toBeDefined();
  rerender(page(true));
  wait(800);
  expect(screen.queryByRole("status")).toBeNull();
});

it("fades when the list does not show the expense", () => {
  save(false);
  fireEvent.click(screen.getByText("Filter"));
  wait(2000);
  expect(screen.queryByRole("status")).toBeNull();
});

it("fades when the list never comes", () => {
  save(false);
  wait(4800);
  expect(screen.queryByRole("status")).toBeNull();
});
