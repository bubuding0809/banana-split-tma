import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import CardDeck from "./CardDeck";
import { setDeck } from "./deck";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/hooks/useIsMobile", () => ({ default: () => true }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    expenseShare: {
      getMyCounterpartyBalances: { useQuery: () => ({ data: undefined }) },
    },
  },
}));
vi.mock("./useSpaces", () => ({
  default: () => ({
    currency: "SGD",
    spaces: [
      { name: "You" },
      { chatId: -1, name: "Flat" },
      { chatId: -2, name: "Trip" },
    ],
  }),
}));
vi.mock("../Snapshot/SnapshotsLink", () => ({
  default: () => null,
  SnapshotsPreview: () => null,
}));
// Without the movement, so that the page changes at once.
vi.stubGlobal("matchMedia", () => ({ matches: true }));

beforeEach(() => {
  vi.useFakeTimers();
  setDeck({ from: 0, offset: 0, target: 0 });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  mocks.navigate.mockClear();
});

const show = (chatId?: number) => (
  <CardDeck chatId={chatId}>
    <section>Mine</section>
  </CardDeck>
);
const scroller = () =>
  document.querySelector<HTMLElement>("[data-slot=card-scroller]")!;
/** What the phone does with a finger: it scrolls, and stops at a card. */
const scrollTo = (place: number) => {
  scroller().scrollLeft = place * 306;
  fireEvent.scroll(scroller());
};
const swipeTo = (place: number) => {
  const card = screen.getByText("Mine");
  fireEvent.touchStart(card, { touches: [{}] });
  scrollTo(place);
  fireEvent.touchEnd(card, { touches: [], changedTouches: [{}] });
};
const wait = () => act(() => vi.advanceTimersByTime(200));
const wentTo = () => mocks.navigate.mock.calls.map(([to]) => to.params?.chatId);

describe("CardDeck", () => {
  it("starts at its own card, in the order of the pictures", () => {
    render(show(-1));
    expect(scroller().scrollLeft).toBe(306);
    wait();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("opens the page of the card that it stops at", () => {
    render(show(-1));
    swipeTo(2);
    wait();
    expect(wentTo()).toEqual(["-2"]);
  });

  it("goes back to your own page from the first group", () => {
    render(show(-1));
    swipeTo(0);
    wait();
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "/chat", replace: true })
    );
  });

  it("opens nothing on the way, or while a finger is on it", () => {
    render(show(-1));
    scrollTo(1.6);
    wait();
    const card = screen.getByText("Mine");
    fireEvent.touchStart(card, { touches: [{}] });
    scrollTo(2);
    wait();
    expect(mocks.navigate).not.toHaveBeenCalled();
    fireEvent.touchEnd(card, { touches: [], changedTouches: [{}] });
    wait();
    expect(wentTo()).toEqual(["-2"]);
  });

  it("goes on with a swipe when the page below it changes", () => {
    const { rerender } = render(show(undefined));
    swipeTo(1);
    wait();
    rerender(show(-1));
    expect(scroller().scrollLeft).toBe(306);
    swipeTo(2);
    wait();
    expect(wentTo()).toEqual(["-1", "-2"]);
  });

  it("never stays between two cards", () => {
    const moveTo = vi.fn(function (
      this: HTMLElement,
      { left }: ScrollToOptions
    ) {
      this.scrollLeft = left!;
      fireEvent.scroll(this);
    });
    HTMLElement.prototype.scrollTo =
      moveTo as typeof Element.prototype.scrollTo;
    render(show(-1));
    // As if the phone had let the card go without a snap point.
    scroller().style.scrollSnapType = "none";
    scrollTo(1.65);
    wait();
    wait();
    expect(scroller().scrollLeft).toBe(2 * 306);
    expect(scroller().style.scrollSnapType).toBe("");
    wait();
    expect(wentTo()).toEqual(["-2"]);
  });

  it("keeps its snap points when its size changes halfway a swipe", () => {
    const { rerender } = render(show(-1));
    fireEvent.touchStart(screen.getByText("Mine"), { touches: [{}] });
    scrollTo(1.4);
    rerender(show(-1));
    expect(scroller().style.scrollSnapType).toBe("");
  });

  it("runs on through more cards only after a long and fast swipe", () => {
    render(show(-1));
    vi.spyOn(scroller(), "clientWidth", "get").mockReturnValue(300);
    const card = screen.getByText("Mine");
    const at = (type: string, clientX: number, timeStamp: number) => {
      const event = new Event(type, { bubbles: true });
      const touches = type === "touchend" ? [] : [{ clientX, target: card }];
      Object.defineProperties(event, {
        timeStamp: { value: timeStamp },
        touches: { value: touches },
        changedTouches: { value: [{ clientX, target: card }] },
      });
      fireEvent(card, event);
    };
    const swipe = (length: number, ms: number) => {
      at("touchstart", 290, 0);
      for (let k = 1; k <= 8; k++)
        at("touchmove", 290 - (length * k) / 8, (ms * k) / 8);
      const runs = scroller().hasAttribute("data-runs");
      at("touchend", 290 - length, ms);
      return runs;
    };
    expect(swipe(250, 100)).toBe(true);
    expect(swipe(250, 500)).toBe(false);
    expect(swipe(80, 40)).toBe(false);
  });
});
