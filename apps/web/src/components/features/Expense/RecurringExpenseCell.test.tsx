import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { trpcMock } from "@/test/trpcMock";
import RecurringExpenseCell from "./RecurringExpenseCell";
import type { RecurringTemplate } from "./recurringTemplate";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const template: RecurringTemplate = {
  id: "t",
  description: "Cleaner bill",
  amount: 200,
  currency: "SGD",
  payerId: 200,
  chatId: 100,
  splitMode: "EQUAL",
  participantIds: [1, 200],
  frequency: "MONTHLY",
  interval: 1,
  weekdays: [],
  anchorDate: new Date(2026, 3, 25),
  endDate: null,
  categoryId: null,
};
const show = (changes: Partial<RecurringTemplate> = {}) =>
  render(<RecurringExpenseCell template={{ ...template, ...changes }} />);

describe("RecurringExpenseCell", () => {
  beforeEach(() => {
    trpcMock.queries["telegram.getChatMember"] = {
      user: { first_name: "Alex", last_name: "Carter" },
    };
    trpcMock.queries["currency.getSupportedCurrencies"] = [
      { code: "SGD", flagEmoji: "🇸🇬" },
    ];
  });
  afterEach(() => {
    cleanup();
    trpcMock.reset();
  });

  it("says who spends what, and on what", () => {
    show();
    expect(screen.getByText("Alex Carter spends")).toBeDefined();
    expect(screen.getByText(/🇸🇬.*200/)).toBeDefined();
    expect(screen.getByText("Cleaner bill")).toBeDefined();
    expect(screen.getByText("Monthly")).toBeDefined();
    cleanup();
    show({ payerId: 1 });
    expect(screen.getByText("You spend")).toBeDefined();
  });

  it("uses the plural unit for longer intervals", () => {
    show({ interval: 2 });
    expect(screen.getByText("Every 2 months")).toBeDefined();
    cleanup();
    show({ frequency: "WEEKLY", interval: 3 });
    expect(screen.getByText("Every 3 weeks")).toBeDefined();
  });

  it("shows the end when nothing comes after it", () => {
    show();
    expect(screen.getByText(/^Next /)).toBeDefined();
    cleanup();
    show({ endDate: new Date() });
    expect(screen.getByText(/^Ends /)).toBeDefined();
  });
});
