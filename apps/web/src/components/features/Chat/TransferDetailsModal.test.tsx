import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import type { TransferTransaction } from "@/types/transaction.types";
import TransferDetailsModal from "./TransferDetailsModal";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const date = new Date(2026, 11, 27);
const show = (
  description: string | null = null,
  batchId: string | null = null
) =>
  render(
    <SnackbarProvider>
      <TransferDetailsModal
        open
        onOpenChange={vi.fn()}
        chatId={100}
        transfer={
          {
            id: "t",
            debtorId: 3,
            creditorId: 1,
            amount: 20,
            currency: "SGD",
            direction: "out",
            sourceChatId: 100,
            sourceChatTitle: "Japan trip",
            targetChatId: 200,
            targetChatTitle: "Housemates",
            description,
            batchId,
            date,
            createdAt: date,
          } as unknown as Omit<TransferTransaction, "type">
        }
      />
    </SnackbarProvider>
  );
const under = (label: string) => screen.getByText(label).parentElement!;

describe("TransferDetailsModal", () => {
  beforeEach(() => {
    trpcMock.queries["telegram.getChatMember"] = {
      user: { first_name: "Sam" },
    };
  });
  afterEach(() => {
    cleanup();
    trpcMock.reset();
  });

  it("shows where it went, and who owes whom", async () => {
    show();
    expect(await screen.findByText("Moved to Housemates")).toBeTruthy();
    expect(screen.getByText("27 Dec 2026")).toBeTruthy();
    expect(under("Owed by").textContent).toBe("Owed bySam");
    expect(under("Owed to").textContent).toBe("Owed toYou");
    expect(document.body.textContent!.match(/20\.00/g)).toHaveLength(1);
    expect(screen.queryByText("Note")).toBeNull();
  });

  it("shows the note", async () => {
    show("For the hotel");
    expect(await screen.findByText("Note")).toBeTruthy();
    expect(screen.getByText("For the hotel")).toBeTruthy();
  });

  it("offers to undo debts that were combined", async () => {
    trpcMock.queries["debtTransfer.getCombined"] = {
      batchId: "b",
      count: 3,
      canUndo: true,
    };
    show(null, "b");
    expect(await screen.findByText("Undo all")).toBeTruthy();
    expect(screen.getByText("The 3 transfers that you combined")).toBeTruthy();
  });

  it("warns that deleting it changes both groups", async () => {
    show();
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect((await screen.findByRole("alertdialog")).textContent).toContain(
      "This reverses the transfer in both groups."
    );
  });
});
