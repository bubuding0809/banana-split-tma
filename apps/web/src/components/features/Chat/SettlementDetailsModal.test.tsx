import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import type { SettlementTransaction } from "@/types/transaction.types";
import SettlementDetailsModal from "./SettlementDetailsModal";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const ME = 1;
const ALEX = 2;
const SAM = 3;
const date = new Date(2026, 11, 27);
const show = (changes: object) =>
  render(
    <SnackbarProvider>
      <SettlementDetailsModal
        open
        onOpenChange={vi.fn()}
        settlement={
          {
            id: "s",
            chatId: 100,
            amount: 20,
            currency: "SGD",
            description: null,
            date,
            createdAt: date,
            ...changes,
          } as unknown as Omit<SettlementTransaction, "type">
        }
      />
    </SnackbarProvider>
  );

describe("SettlementDetailsModal", () => {
  beforeEach(() => {
    // Telegram knows nobody here, so that each has their own name.
    trpcMock.queries["chat.getChat"] = {
      members: [
        { id: ALEX, firstName: "Alex", lastName: "Carter" },
        { id: SAM, firstName: "Sam", lastName: "Wilson" },
      ],
    };
  });
  afterEach(() => {
    cleanup();
    trpcMock.reset();
  });

  it.each([
    [ALEX, ME, "Alex paid you"],
    [ME, ALEX, "You paid Alex"],
    [ALEX, SAM, "Alex paid Sam"],
  ])("says who paid whom (%i to %i)", async (senderId, receiverId, title) => {
    show({ senderId, receiverId });
    expect(await screen.findByText(title)).toBeTruthy();
    expect(screen.getByText("27 Dec 2026")).toBeTruthy();
    expect(document.body.textContent!.match(/20\.00/g)).toHaveLength(1);
    expect(screen.queryByText("Note")).toBeNull();
  });

  it("shows the note", async () => {
    show({ senderId: ALEX, receiverId: ME, description: "Thanks!" });
    expect(await screen.findByText("Note")).toBeTruthy();
    expect(screen.getByText("Thanks!")).toBeTruthy();
  });

  it("waits for a name", async () => {
    trpcMock.reset();
    show({ senderId: ALEX, receiverId: ME });
    await screen.findByText("27 Dec 2026");
    expect(document.body.textContent).not.toContain("User 2");
  });
});
