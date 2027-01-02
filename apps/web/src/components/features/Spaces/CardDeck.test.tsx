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
});
