import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import CardDeck from "./CardDeck";
import { setDeck } from "./deck";

const mocks = vi.hoisted(() => ({ navigate: vi.fn() }));

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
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
  setDeck({ from: 0, offset: 0, target: 0, speed: 0 });
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(300);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  mocks.navigate.mockClear();
});

const swipe = (
  chatId: number | undefined,
  [fromX, toX]: [number, number],
  [fromY, toY] = [100, 100]
) => {
  render(
    <CardDeck chatId={chatId}>
      <section>Mine</section>
    </CardDeck>
  );
  const card = screen.getByText("Mine");
  const touches = (part: number) => ({
    touches: [
      {
        clientX: fromX + (toX - fromX) * part,
        clientY: fromY + (toY - fromY) * part,
      },
    ],
  });
  fireEvent.touchStart(card, touches(0));
  for (const part of [0.25, 0.5, 0.75, 1])
    fireEvent.touchMove(card, touches(part));
  fireEvent.touchEnd(card, { touches: [] });
};

const wentTo = () => mocks.navigate.mock.calls.map(([to]) => to.params?.chatId);

describe("CardDeck", () => {
  it("goes to the next card, in the order of the pictures", () => {
    swipe(-1, [300, 80]);
    expect(wentTo()).toEqual(["-2"]);
  });

  it("goes back to your own page from the first group", () => {
    swipe(-1, [80, 300]);
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ to: "/chat", replace: true })
    );
  });

  it("stays at both ends", () => {
    swipe(undefined, [80, 300]);
    cleanup();
    swipe(-2, [300, 80]);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("leaves scrolling, and swiping back from the edge, alone", () => {
    swipe(-1, [200, 180], [300, 100]);
    cleanup();
    swipe(-1, [5, 250]);
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
