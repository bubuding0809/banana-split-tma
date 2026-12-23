import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { MoveDebtSheet } from "./MoveDebtSheet";
import type { MoveParams } from "./deriveMoveParams";

afterEach(() => cleanup());

vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: { ifAvailable: vi.fn() },
    notificationOccurred: { ifAvailable: vi.fn() },
  },
  initDataRaw: vi.fn(() => "raw-init-data"),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: vi.fn() }),
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: any) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({ open, children }: any) => (open ? children : null),
}));
vi.mock("@/components/telegram/ConfirmDialog", () => ({
  default: ({ open, description, action, onConfirm }: any) =>
    open ? (
      <>
        <p>{description}</p>
        <button onClick={onConfirm}>{action}</button>
      </>
    ) : null,
}));

const mutate = vi.fn();
vi.mock("@utils/trpc", () => ({
  trpc: {
    expenseShare: {
      getEligibleTransferTargets: {
        useQuery: vi.fn(() => ({
          data: [
            { chatId: 200, chatTitle: "LADS 2026", memberCount: 5 },
            { chatId: 300, chatTitle: "Ski 2026", memberCount: 3 },
          ],
          isLoading: false,
        })),
      },
    },
    debtTransfer: {
      createTransfer: {
        useMutation: vi.fn(() => ({ mutate, isPending: false })),
      },
    },
    useUtils: vi.fn(() => ({
      debtTransfer: { getAllByChat: { invalidate: vi.fn() } },
      currency: { getCurrenciesWithBalance: { invalidate: vi.fn() } },
      chat: { getBulkChatDebts: { invalidate: vi.fn() } },
      expenseShare: {
        getMyBalancesAcrossChats: { invalidate: vi.fn() },
        getMyCounterpartyBalances: { invalidate: vi.fn() },
      },
    })),
  },
}));

vi.mock("@/components/ui/MemberAvatar", () => ({
  default: () => <span data-testid="avatar" />,
}));

const move: MoveParams = {
  debtorId: 1,
  creditorId: 2,
  amount: 71.79,
  currency: "SGD",
  sourceChatId: 100,
  sourceChatTitle: "Japan Trip",
  callerOwes: true,
};

describe("MoveDebtSheet", () => {
  it("lists each eligible target group", () => {
    render(
      <MoveDebtSheet
        open
        move={move}
        counterpartyUserId={2}
        counterpartyName="Sean"
        onOpenChange={() => {}}
        onAfterMutate={() => {}}
      />
    );
    expect(screen.getByText("LADS 2026")).toBeTruthy();
    expect(screen.getByText("Ski 2026")).toBeTruthy();
  });

  it("asks first, then moves the debt to the picked group", () => {
    render(
      <MoveDebtSheet
        open
        move={move}
        counterpartyUserId={2}
        counterpartyName="Sean"
        onOpenChange={() => {}}
        onAfterMutate={() => {}}
      />
    );
    fireEvent.click(screen.getByText("Ski 2026"));
    expect(mutate).not.toHaveBeenCalled();
    expect(
      screen.getByText(/Moves \$?.*71\.79 from "Japan Trip" to "Ski 2026"/)
    ).toBeTruthy();
    fireEvent.click(screen.getByText("Move"));
    expect(mutate).toHaveBeenCalledWith({
      sourceChatId: 100,
      targetChatId: 300,
      debtorId: 1,
      creditorId: 2,
      amount: 71.79,
      currency: "SGD",
    });
  });

  it("shows an empty state when there are no shared groups", async () => {
    const { trpc } = await import("@utils/trpc");
    (
      trpc.expenseShare.getEligibleTransferTargets.useQuery as any
    ).mockReturnValueOnce({ data: [], isLoading: false });
    render(
      <MoveDebtSheet
        open
        move={move}
        counterpartyUserId={2}
        counterpartyName="Sean"
        onOpenChange={() => {}}
        onAfterMutate={() => {}}
      />
    );
    expect(screen.getByText(/No shared groups with Sean/i)).toBeTruthy();
  });
});
