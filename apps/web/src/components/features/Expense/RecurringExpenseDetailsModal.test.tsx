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
const headings = () =>
  screen.getAllByRole("heading", { level: 2 }).map((el) => el.textContent);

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

  it("shows the expense, the split and the schedule", async () => {
    show();
    expect(await screen.findByText("Cleaner bill")).toBeDefined();
    for (const title of [
      "What was this for?",
      "Who paid for this?",
      "Split amounts",
      "How is this expense split?",
      "Schedule",
    ])
      expect(headings()).toContain(title);
    expect(screen.getAllByText(/100\.00/)).toHaveLength(2);
    expect(screen.getByText("Mon, Fri")).toBeDefined();
    expect(screen.getByText("Never")).toBeDefined();
  });

  it("leaves out amounts it cannot work out", async () => {
    show({ splitMode: "SHARES" });
    expect(await screen.findByText("Split by shares")).toBeDefined();
    expect(headings()).not.toContain("Split amounts");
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
