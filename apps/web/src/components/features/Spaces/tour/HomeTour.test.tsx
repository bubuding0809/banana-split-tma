import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setDeck } from "../deck";
import HomeTour from "./HomeTour";
import { getHint, isTouring, startTour } from "./tour";

const mocks = vi.hoisted(() => ({
  path: "/chat",
  isPlanning: false,
  isSelected: false,
  groups: [] as number[],
  show: vi.fn(),
  saveSeen: vi.fn(),
}));
vi.mock("../useMyGroups", () => ({
  useMyGroups: () => ({ data: { groups: mocks.groups }, isPending: false }),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    debtTransfer: {
      getCombinePlan: { useQuery: () => ({ isPending: mocks.isPlanning }) },
    },
  },
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("./seen", () => ({ saveSeen: mocks.saveSeen }));
vi.mock("../CardShape", () => ({ wantsCalm: () => true }));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: mocks.path }),
}));

interface Has {
  groups?: number[];
  combine?: boolean;
  simplify?: boolean;
}
const targets = ({
  groups = [-1, -2],
  combine = true,
  simplify = true,
}: Has) => {
  const here = /-\d+$/.exec(mocks.path)?.[0] ?? "0";
  return (
    <>
      <div data-tour="groups">
        {[0, ...groups].map((id) => (
          <i
            key={id}
            data-space={id}
            data-here={here === `${id}` || undefined}
          />
        ))}
      </div>
      <div data-tour="swipe" />
      <i data-tour="snapshots" />
      <i data-tour="settings" />
      {here === "0" ? (
        combine && <button data-tour="combine">Combine</button>
      ) : (
        <>
          <i data-tour="transactions" aria-selected={mocks.isSelected} />
          {simplify && !mocks.isSelected && <i data-tour="simplify" />}
          {mocks.isSelected && <i data-tour="filters" />}
        </>
      )}
    </>
  );
};
const page = (has: Has) => (
  <>
    {/* Other pages have none of this. */}
    {/^\/chat(\/-\d+)?$/.test(mocks.path) && targets(has)}
    <HomeTour />
  </>
);
const wait = (ms: number) => {
  act(() => vi.advanceTimersByTime(ms));
  // What changed by then also has to show.
  act(() => vi.advanceTimersByTime(50));
};
/** Opens the walkthrough, and gives a way to get to other pages. */
const start = (has: Has = {}) => {
  mocks.groups = has.groups ?? [-1, -2];
  const view = render(page(has));
  wait(1000);
  return (path: string) => {
    mocks.path = path;
    view.rerender(page(has));
    wait(1000);
  };
};
/** What it says, if it can be seen. */
const words = () => {
  const bubble = screen.queryByRole("status", { hidden: true });
  return bubble?.style.opacity === "1" ? bubble.textContent : "";
};
const tap = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("the hint on the home screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 100, 100, 50)
    );
    mocks.path = "/chat";
    mocks.isPlanning = false;
    mocks.isSelected = false;
    startTour();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("leads into a group and down its page", () => {
    const open = start();
    expect(words()).toBe("One debt per friend");
    expect(getHint()).toBe("combine");
    tap("Combine");
    wait(1000);
    expect(words()).toBe("Swipe for your groups");
    wait(20_000);
    expect(words()).toBe("Swipe for your groups");
    open("/chat/-1");
    expect(words()).toBe("Snapshots are here");
    wait(2000);
    expect(words()).toBe("And settings");
    wait(2200);
    expect(words()).toBe("Simplify debts here");
    wait(2600);
    expect(words()).toBe("Tap for transactions");
    wait(20_000);
    expect(words()).toBe("Tap for transactions");
    mocks.isSelected = true;
    open("/chat/-1");
    expect(words()).toBe("Filter them here");
    wait(4000);
    wait(1000);
    expect(isTouring()).toBe(false);
  });

  it("starts with the card when there is nothing to combine", () => {
    start({ combine: false });
    expect(words()).toBe("Swipe for your groups");
  });

  it("waits until that is known", () => {
    mocks.isPlanning = true;
    start({ combine: false });
    expect(words()).toBe("");
  });

  it("starts at the card in a group too, if there are more", () => {
    mocks.path = "/chat/-1";
    const open = start();
    expect(words()).toBe("Swipe for your groups");
    open("/chat/-2");
    expect(words()).toBe("Snapshots are here");
  });

  it("starts with snapshots in the only group", () => {
    mocks.path = "/chat/-1";
    start({ groups: [-1] });
    expect(words()).toBe("Snapshots are here");
  });

  it("skips what they opened by themselves", () => {
    mocks.path = "/chat/-1";
    const open = start({ groups: [-1] });
    open("/chat/-1/settings");
    wait(20_000);
    expect(words()).toBe("");
    open("/chat/-1");
    expect(words()).toBe("Simplify debts here");
  });

  it("goes on from the tab they are in, and comes back for the rest", () => {
    mocks.path = "/chat/-1";
    mocks.isSelected = true;
    const open = start({ groups: [-1] });
    wait(500);
    expect(words()).toBe("Filter them here");
    mocks.isSelected = false;
    open("/chat/-1");
    wait(600);
    expect(words()).toBe("Snapshots are here");
  });

  it("does not wait once they have read it and go on", () => {
    mocks.path = "/chat/-1";
    start({ groups: [-1] });
    expect(words()).toBe("Snapshots are here");
    wait(800);
    fireEvent.click(document.body);
    wait(50);
    expect(words()).toBe("And settings");
    // Too soon to have read this one.
    fireEvent.click(document.body);
    wait(50);
    expect(words()).toBe("And settings");
  });

  it("is done with the swipe as soon as they let go of the card", () => {
    start({ combine: false });
    act(() => {
      setDeck({ from: 0, offset: 0.4, target: 1, speed: 2 });
      vi.advanceTimersByTime(50);
    });
    expect(words()).toBe("");
    act(() => setDeck({ from: 0, offset: 0, target: 0, speed: 0 }));
  });

  it("goes on when there is nothing to simplify with", () => {
    mocks.path = "/chat/-1";
    start({ groups: [-1], simplify: false });
    wait(2500);
    wait(2500);
    wait(1500);
    expect(words()).toBe("Tap for transactions");
  });

  it("says where it went when it is put away", () => {
    start();
    tap("Hide hints");
    wait(1000);
    expect(isTouring()).toBe(false);
    expect(mocks.show).toHaveBeenCalledOnce();
  });
});
