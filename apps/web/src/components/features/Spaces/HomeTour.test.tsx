import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import HomeTour from "./HomeTour";

const groups = vi.hoisted(() => ({ current: [] as object[] }));
vi.mock("./useMyGroups", () => ({
  useMyGroups: () => ({ data: { groups: groups.current }, isPending: false }),
}));
vi.mock("@repo/wrapped/Banana", () => ({ default: () => null }));
vi.mock("@repo/ui/telegram", () => ({
  scrollToTop: vi.fn(),
  useBackButton: vi.fn(),
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: { ifAvailable: vi.fn() } },
}));

const show = () => {
  const onDone = vi.fn();
  render(
    <>
      {["groups", "card", "card-buttons"].map((name) => (
        <div key={name} data-tour={name} />
      ))}
      <HomeTour onDone={onDone} />
    </>
  );
  return onDone;
};
const title = () => screen.getByRole("heading").textContent;
const tap = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("the walkthrough of the home screen", () => {
  beforeEach(() => {
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 10, 100, 50)
    );
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("goes over the groups, the card and its buttons", () => {
    groups.current = [{}];
    const onDone = show();
    expect(title()).toBe("All your groups");
    tap("Next");
    expect(title()).toBe("Or just swipe");
    tap("Next");
    expect(title()).toBe("Snapshots and settings");
    expect(onDone).not.toHaveBeenCalled();
    tap("Got it");
    expect(onDone).toHaveBeenCalledOnce();
  });

  it("leaves out the groups for who has none", () => {
    groups.current = [];
    show();
    expect(title()).toBe("Snapshots and settings");
    expect(screen.getByRole("button", { name: "Got it" })).toBeTruthy();
  });
});
