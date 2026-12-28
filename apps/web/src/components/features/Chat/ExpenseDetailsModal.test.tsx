import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import type { ExpenseTransaction } from "@/types/transaction.types";
import ExpenseDetailsModal from "./ExpenseDetailsModal";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => navigate }));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const ME = 1;
const ALEX = 2;
const SAM = 3;
const date = new Date(2026, 11, 27);
const share = (userId: number, amount: number) => ({ userId, amount });
const expense = {
  id: "ramen",
  chatId: 100,
  description: "Ramen dinner",
  amount: 60,
  currency: "SGD",
  payerId: ALEX,
  splitMode: "EQUAL",
  categoryId: null,
  recurringTemplateId: null,
  shares: [share(ALEX, 20), share(ME, 20), share(SAM, 20)],
  date,
  createdAt: date,
} as unknown as Omit<ExpenseTransaction, "type">;
const show = (changes: object = {}) =>
  render(
    <SnackbarProvider>
      <ExpenseDetailsModal
        open
        onOpenChange={vi.fn()}
        onEdit={vi.fn()}
        expense={{ ...expense, ...changes }}
        categoryEmoji="🍜"
        categoryTitle="Food"
      />
    </SnackbarProvider>
  );
const schedule = (status: string, endDate: Date | null = null) => {
  trpcMock.queries["expense.recurring.get"] = {
    id: "t",
    chatId: 100n,
    payerId: 2n,
    participantIds: [1n, 2n],
    amount: "60",
    frequency: "MONTHLY",
    interval: 1,
    weekdays: [],
    anchorDate: date.toISOString(),
    endDate,
    status,
  };
};
/** The text next to a label in a card. */
const under = (label: string) => screen.getByText(label).parentElement!;

describe("ExpenseDetailsModal", () => {
  beforeEach(() => {
    trpcMock.queries["telegram.getChatMember"] = {
      user: { first_name: "Alex" },
    };
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    trpcMock.reset();
  });

  it("shows what it was, who paid, and your share", async () => {
    show();
    expect(await screen.findByText("Ramen dinner")).toBeTruthy();
    expect(screen.getByText("Food · 27 Dec 2026")).toBeTruthy();
    expect(under("Paid by").textContent).toBe("Paid byAlex");
    expect(under("Your share").textContent).toMatch(/20\.00$/);
    expect(document.body.textContent).not.toMatch(/you owe/i);
  });

  it("shows what you lent when you paid", async () => {
    show({ payerId: ME });
    expect(
      (await screen.findByText("Paid by")).parentElement!.textContent
    ).toBe("Paid byYou");
    expect(under("You lent").textContent).toMatch(/40\.00$/);
  });

  it("says so when you are not in it", async () => {
    show({ shares: [share(ALEX, 30), share(SAM, 30)] });
    expect(await screen.findByText("Not involved")).toBeTruthy();
    expect(screen.queryByText("Your share")).toBeNull();
  });

  it("puts you first in the split", async () => {
    show();
    await screen.findByText("Split equally");
    const rows = [...document.querySelectorAll('[data-slot="cell"]')];
    expect(rows[0]!.textContent).toBe("Split equally3 people");
    expect(rows[1]!.textContent).toContain("You");
    expect(rows).toHaveLength(4);
  });

  it("uses the saved name of a payer who left", async () => {
    delete trpcMock.queries["telegram.getChatMember"];
    trpcMock.queries["chat.getChat"] = {
      members: [{ id: ALEX, firstName: "Alex", lastName: "Carter" }],
    };
    show();
    expect(
      (await screen.findByText("Paid by")).parentElement!.textContent
    ).toBe("Paid byAlex Carter");
  });

  it("uses the saved name when Telegram answers without one", async () => {
    trpcMock.queries["telegram.getChatMember"] = { user: { first_name: "" } };
    trpcMock.queries["chat.getChat"] = {
      members: [{ id: ALEX, firstName: "Alex", lastName: "Carter" }],
    };
    show();
    expect(
      (await screen.findByText("Paid by")).parentElement!.textContent
    ).toBe("Paid byAlex Carter");
  });

  it("leads to the schedule that made it", async () => {
    schedule("ACTIVE");
    show({ recurringTemplateId: "t" });
    expect(await screen.findByText("Monthly")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Manage schedule" }));
    expect(navigate).toHaveBeenCalledWith({
      to: "/chat/$chatId/edit-recurring/$templateId",
      params: { chatId: "100", templateId: "t" },
    });
  });

  it("only mentions a schedule that ended", async () => {
    schedule("ENDED", date);
    show({ recurringTemplateId: "t" });
    expect(
      await screen.findByText(/From a recurring schedule that ended on/)
    ).toBeTruthy();
    expect(screen.queryByText("Manage schedule")).toBeNull();
  });

  it.each(["CANCELED", undefined])(
    "shows no schedule when it is %s",
    async (status) => {
      if (status) schedule(status);
      show({ recurringTemplateId: "t" });
      await screen.findByText("Ramen dinner");
      expect(screen.queryByText("Repeats")).toBeNull();
      expect(document.body.textContent).not.toContain("recurring schedule");
    }
  );
});
