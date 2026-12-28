import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import RecurringExpenseDetailsModal from "./RecurringExpenseDetailsModal";
import type { RecurringTemplate } from "./recurringTemplate";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const template: RecurringTemplate = {
  id: "t",
  chatId: 100,
  payerId: 200,
  description: "Cleaner bill",
  amount: 200,
  currency: "SGD",
  splitMode: "EQUAL",
  participantIds: [200, 1],
  categoryId: null,
  frequency: "WEEKLY",
  interval: 1,
  weekdays: ["MON", "FRI"],
  anchorDate: new Date(2026, 3, 25),
  endDate: null,
};
const handlers = { onOpenChange: vi.fn(), onEdit: vi.fn() };
const show = (changes: Partial<RecurringTemplate> = {}) =>
  render(
    <SnackbarProvider>
      <RecurringExpenseDetailsModal
        open
        template={{ ...template, ...changes }}
        userId={1}
        {...handlers}
      />
    </SnackbarProvider>
  );
/** The text next to a label in a card. */
const under = (label: string) => screen.getByText(label).parentElement!;

describe("RecurringExpenseDetailsModal", () => {
  beforeEach(() => {
    trpcMock.queries["telegram.getChatMember"] = {
      user: { first_name: "Alex", last_name: "Carter" },
    };
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    trpcMock.reset();
  });

  it("shows the schedule, who pays, and an equal split", async () => {
    show();
    expect(await screen.findByText("Cleaner bill")).toBeDefined();
    expect(under("Repeats").textContent).toBe("RepeatsWeeklyMon, Fri");
    expect(under("Paid by").textContent).toBe("Paid byAlex Carter");
    expect(under("Your share").textContent).toMatch(/100\.00$/);
    // Your share, and one for each person.
    expect(screen.getAllByText(/100\.00/)).toHaveLength(3);
  });

  it("shows what you lend each time when you pay", async () => {
    show({ payerId: 1 });
    expect((await screen.findByText("You lend")).parentElement!.textContent)
      // Not all 200, because half is yours.
      .toMatch(/100\.00$/);
  });

  it.each([
    // 3 parts of 200 for Alex, and 1 for you.
    ["SHARES", 3, 1, "150.00", "50.00"],
    ["EXACT", 120, 80, "120.00", "80.00"],
    ["PERCENTAGE", 90, 10, "180.00", "20.00"],
  ] as const)(
    "shows the amounts of a split by %s",
    async (splitMode, theirs, yours, theirAmount, yourAmount) => {
      show({
        splitMode,
        customSplits: [
          { userId: 200, amount: theirs },
          { userId: 1, amount: yours },
        ],
      });
      expect(
        (await screen.findByText("Your share")).parentElement!.textContent
      ).toContain(yourAmount);
      // Your share, and your row.
      expect(screen.getAllByText(new RegExp(`\\D${yourAmount}$`))).toHaveLength(
        2
      );
      expect(
        screen.getAllByText(new RegExp(`\\D${theirAmount}$`))
      ).toHaveLength(1);
    }
  );

  it("shows names only when someone's part is missing", async () => {
    show({ splitMode: "SHARES", customSplits: [{ userId: 200, amount: 3 }] });
    expect(await screen.findByText("Split by shares")).toBeDefined();
    expect(screen.queryByText("Your share")).toBeNull();
  });

  it("names the people of a split it cannot work out", async () => {
    show({ splitMode: "SHARES" });
    expect(await screen.findByText("Split by shares")).toBeDefined();
    expect(screen.getByText("2 people")).toBeDefined();
    expect(screen.getByText("You")).toBeDefined();
    expect(screen.queryByText("Your share")).toBeNull();
    expect(document.body.textContent!.match(/\d\.\d\d/g)).toHaveLength(1);
  });

  it("tells a schedule that runs from one that is still to start", async () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 28), toFake: ["Date"] });
    show();
    expect(await screen.findByText(/Since 25 Apr 2026/)).toBeDefined();
    cleanup();
    show({ anchorDate: new Date(2027, 0, 27) });
    expect(await screen.findByText(/Starts 27 Jan 2027/)).toBeDefined();
    vi.useRealTimers();
  });

  it("edits, and deletes after asking", async () => {
    const cancel = trpcMock.onMutation("expense.recurring.cancel");
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(handlers.onEdit).toHaveBeenCalledOnce();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    expect(dialog.textContent).toContain("Past expenses are kept.");
    expect(cancel).not.toHaveBeenCalled();
    fireEvent.click(
      [...dialog.querySelectorAll("button")].find(
        (button) => button.textContent === "Delete"
      )!
    );
    await waitFor(() =>
      expect(handlers.onOpenChange).toHaveBeenCalledWith(false)
    );
    expect(cancel).toHaveBeenCalledWith({ templateId: "t" });
    expect(trpcMock.invalidated).toContain("expense.recurring.list");
  });
});
