import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { RecurrenceValue } from "./RecurrencePickerSheet";
import RepeatAndEndDateSection from "./RepeatAndEndDateSection";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));

const onChange = vi.fn();
const Harness = ({ start }: { start: Partial<RecurrenceValue> }) => {
  const [value, setValue] = useState<RecurrenceValue>({
    preset: "NONE",
    customFrequency: "WEEKLY",
    customInterval: 1,
    weekdays: [],
    ...start,
  });
  return (
    <RepeatAndEndDateSection
      value={value}
      // A Wednesday.
      startDate="2026-12-23"
      onChange={(next) => {
        onChange(next);
        setValue(next);
      }}
    />
  );
};
const openPicker = async (current: string) => {
  fireEvent.click(
    screen.getByRole("button", { name: new RegExp(`Repeat.*${current}`) })
  );
  await screen.findByRole("dialog");
};
const press = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));

describe("RepeatAndEndDateSection", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("has an end date only while it repeats", () => {
    render(<Harness start={{}} />);
    expect(screen.queryByText("End Date")).toBeNull();
    cleanup();
    render(<Harness start={{ preset: "MONTHLY" }} />);
    expect(screen.getByText("Monthly")).toBeDefined();
    expect(screen.getByText("End Date")).toBeDefined();
  });

  it("clears the end date", () => {
    render(<Harness start={{ preset: "DAILY", endDate: "2027-01-31" }} />);
    press("Clear End Date");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ preset: "DAILY", endDate: undefined })
    );
  });

  it("starts weekly on the day of the expense, and saves on Done", async () => {
    render(<Harness start={{}} />);
    await openPicker("Never");
    press("Weekly");
    const wednesday = await screen.findByRole("checkbox", {
      name: "Wednesday",
    });
    expect(wednesday.getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByText("Monday"));
    expect(onChange).not.toHaveBeenCalled();
    press("Done");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ preset: "WEEKLY", weekdays: ["MON", "WED"] })
    );
  });

  it("forgets everything when set to Never", async () => {
    render(<Harness start={{ preset: "MONTHLY", endDate: "2027-01-31" }} />);
    await openPicker("Monthly");
    press("Never");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ preset: "NONE", endDate: undefined })
    );
  });
});
