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
  isPlanning: false,
  groups: [] as number[],
  show: vi.fn(),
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
vi.mock("../CardShape", () => ({ wantsCalm: () => true }));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: mocks.path }),
}));

interface Has {
  groups?: number[];
  combine?: boolean;
}
const page = ({ groups = [-1, -2], combine = true }: Has) => (
  <>
    <div data-tour="groups">
      {[0, ...groups].map((id) => (
        <button
          key={id}
          data-space={id}
          data-here={mocks.path.endsWith(`/${id}`) || undefined}
        >
          {id}
        </button>
      ))}
    </div>
    <div data-tour="card" />
    {combine && <button data-tour="combine">Combine</button>}
    <HomeTour />
  </>
);
/** Opens the walkthrough, and gives a way to get to other pages. */
const start = (has: Has = {}) => {
  mocks.groups = has.groups ?? [-1, -2];
  const view = render(page(has));
  const wait = () => act(() => vi.advanceTimersByTime(1000));
  wait();
  return (path: string) => {
    mocks.path = path;
    view.rerender(page(has));
    wait();
  };
};
const words = () => screen.queryByRole("status")?.textContent;
const tap = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("the hint on the home screen", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.path = "/chat";
    mocks.isPlanning = false;
    startTour();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("leads from combining into the groups", () => {
    const open = start();
    expect(words()).toBe("One debt per friend");
    expect(getHint()).toBe("combine");
    tap("Combine");
    act(() => vi.advanceTimersByTime(1000));
    expect(words()).toBe("Swipe for your groups");
    open("/chat/-1");
    expect(words()).toBe("Or just tap");
    open("/chat/-2");
    expect(isTouring()).toBe(false);
  });

  it("starts with the card when there is nothing to combine", () => {
    start({ combine: false });
    expect(words()).toBe("Swipe for your groups");
  });

  it("waits until that is known", () => {
    mocks.isPlanning = true;
    start({ combine: false });
    expect(words()).toBeUndefined();
  });

  it("is over after the swipe for who has one group", () => {
    const open = start({ groups: [-1], combine: false });
    open("/chat/-1");
    expect(isTouring()).toBe(false);
  });

  it("shows swiping to who tapped", () => {
    const open = start({ combine: false });
    tap("-1");
    open("/chat/-1");
    expect(words()).toBe("Swipe for your groups");
  });

  it("says where it went when it is put away", () => {
    start();
    tap("Hide hints");
    act(() => vi.advanceTimersByTime(1000));
    expect(isTouring()).toBe(false);
    expect(mocks.show).toHaveBeenCalledOnce();
  });
});
