import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ScheduleCard, { type Schedule } from "./ScheduleCard";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const monthly: Schedule = {
  frequency: "MONTHLY",
  interval: 1,
  weekdays: [],
  anchorDate: new Date(2026, 11, 27),
  endDate: null,
};
const show = (changes: Partial<Schedule> = {}, onManage?: () => void) =>
  render(
    <ScheduleCard schedule={{ ...monthly, ...changes }} onManage={onManage} />
  );

describe("ScheduleCard", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28), toFake: ["Date"] });
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("shows how often, and when next", () => {
    show();
    for (const text of ["Repeats", "Monthly", "Next", "27 Jan 2027"])
      expect(screen.getByText(text)).toBeTruthy();
    expect(screen.queryByText("Ends")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("spells out a custom repeat and its days", () => {
    show({ frequency: "WEEKLY", interval: 2, weekdays: ["MON", "FRI"] });
    expect(screen.getByText("Every 2 weeks")).toBeTruthy();
    expect(screen.getByText("Mon, Fri")).toBeTruthy();
  });

  it("adds the last day when there is one", () => {
    show({ endDate: new Date(2027, 5, 27) });
    expect(screen.getByText("27 Jan 2027")).toBeTruthy();
    expect(screen.getByText("Ends")).toBeTruthy();
    expect(screen.getByText("27 Jun 2027")).toBeTruthy();
  });

  it("has no next date when it ends before that", () => {
    show({ endDate: new Date(2027, 0, 10) });
    expect(screen.getAllByText("Ends")).toHaveLength(1);
    expect(screen.getAllByText("10 Jan 2027")).toHaveLength(1);
    expect(screen.queryByText("Next")).toBeNull();
  });

  it("can lead to the schedule", () => {
    const onManage = vi.fn();
    show({}, onManage);
    fireEvent.click(screen.getByRole("button", { name: "Manage schedule" }));
    expect(onManage).toHaveBeenCalledOnce();
  });
});
