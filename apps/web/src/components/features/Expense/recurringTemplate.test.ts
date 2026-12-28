import { describe, expect, it } from "vitest";
import {
  recurrenceChanges,
  recurrenceProblem,
  toRecurrenceValue,
  toRecurringTemplate,
} from "./recurringTemplate";

const template = toRecurringTemplate({
  id: "t",
  chatId: BigInt(-100),
  payerId: BigInt(1),
  participantIds: [BigInt(1), BigInt(2)],
  description: "Scooter rental",
  amount: "35",
  currency: "SGD",
  splitMode: "EQUAL",
  categoryId: null,
  frequency: "WEEKLY",
  interval: 1,
  weekdays: ["MON"],
  anchorDate: new Date(2026, 11, 7, 9),
  endDate: null,
});
const value = toRecurrenceValue(template);

describe("recurring template", () => {
  it("turns ids and amounts into numbers", () => {
    expect(template).toMatchObject({
      chatId: -100,
      payerId: 1,
      participantIds: [1, 2],
      amount: 35,
    });
  });

  it("reads the saved split, where ids are text", () => {
    const { customSplits } = toRecurringTemplate({
      ...template,
      splitMode: "SHARES",
      customSplits: [{ userId: "9000000001", amount: 2 }],
    });
    expect(customSplits).toEqual([{ userId: 9000000001, amount: 2 }]);
  });

  it("finds no changes in the saved schedule, whichever preset it uses", () => {
    expect(recurrenceChanges(template, value)).toBeNull();
    expect(
      recurrenceChanges(template, {
        ...value,
        preset: "CUSTOM",
        customFrequency: "WEEKLY",
        customInterval: 1,
      })
    ).toBeNull();
  });

  it("returns only what changed", () => {
    expect(
      recurrenceChanges(template, { ...value, weekdays: ["MON", "FRI"] })
    ).toEqual({ weekdays: ["MON", "FRI"] });
    expect(
      recurrenceChanges(template, { ...value, preset: "MONTHLY" })
    ).toEqual({ frequency: "MONTHLY", weekdays: [] });
  });

  it("includes the last day, and can remove the end date", () => {
    expect(
      recurrenceChanges(template, { ...value, endDate: "2027-01-04" })
    ).toEqual({ endDate: new Date(2027, 0, 4, 23, 59, 59) });
    expect(
      recurrenceChanges({ ...template, endDate: new Date(2027, 0, 4) }, value)
    ).toEqual({ endDate: null });
  });

  it("needs a day, and an end date after the next occurrence", () => {
    const { anchorDate } = template;
    expect(recurrenceProblem(value, anchorDate)).toBeNull();
    expect(recurrenceProblem({ ...value, weekdays: [] }, anchorDate)).toBe(
      "Pick at least one day"
    );
    expect(
      recurrenceProblem({ ...value, endDate: "2026-12-13" }, anchorDate)
    ).toBe("End date must be on or after 14 Dec 2026 (the next occurrence)");
    expect(
      recurrenceProblem({ ...value, endDate: "2026-12-14" }, anchorDate)
    ).toBeNull();
  });
});
