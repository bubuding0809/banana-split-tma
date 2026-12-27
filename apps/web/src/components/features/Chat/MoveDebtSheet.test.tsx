import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MoveParams } from "./deriveMoveParams";
import { MoveDebtSheet } from "./MoveDebtSheet";

const { mutate, show, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  show: vi.fn(),
  state: {
    targets: [] as { chatId: number; chatTitle: string; memberCount: number }[],
    balances: [] as unknown[],
    isSuccess: false,
    options: {} as { onError: (error: { message: string }) => void },
  },
}));

vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: { ifAvailable: vi.fn() },
    notificationOccurred: { ifAvailable: vi.fn() },
    selectionChanged: { ifAvailable: vi.fn() },
  },
  initDataRaw: vi.fn(() => "raw-init-data"),
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
  prefersCalm: () => false,
  preloadBanana: vi.fn(),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show }),
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: ReactNode }) => children,
  DrawerFooter: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({
    open,
    onOpenChange,
    children,
  }: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    children: ReactNode;
  }) =>
    open && (
      <>
        <button onClick={() => onOpenChange(false)}>Close</button>
        {children}
      </>
    ),
}));
vi.mock("@/utils/trpc", () => {
  const invalidate = { invalidate: vi.fn() };
  return {
    trpc: {
      expenseShare: {
        getEligibleTransferTargets: {
          useQuery: () => ({ data: state.targets, isLoading: false }),
        },
        getMyBalancesAcrossChats: {
          useQuery: () => ({ data: { balances: state.balances } }),
        },
      },
      debtTransfer: {
        createTransfer: {
          useMutation: (options: typeof state.options) => {
            state.options = options;
            return { mutate, isSuccess: state.isSuccess, reset: vi.fn() };
          },
        },
      },
      useUtils: () => ({
        debtTransfer: { getAllByChat: invalidate },
        currency: { getCurrenciesWithBalance: invalidate },
        chat: { getBulkChatDebts: invalidate },
        expenseShare: {
          getMyBalancesAcrossChats: invalidate,
          getMyCounterpartyBalances: invalidate,
        },
      }),
    },
  };
});

const move: MoveParams = {
  debtorId: 1,
  creditorId: 2,
  amount: 71.79,
  currency: "SGD",
  sourceChatId: 100,
  sourceChatTitle: "Japan Trip",
  callerOwes: true,
};
const lads = { chatId: 200, chatTitle: "LADS 2026", memberCount: 5 };
const ski = { chatId: 300, chatTitle: "Ski 2026", memberCount: 3 };
/** What Sean and you have open in a group. */
const between = (chatId: number, net: number, simplified = false) => ({
  chatId,
  debtSimplificationEnabled: simplified,
  counterparties: [{ userId: 2, currency: "SGD", net }],
});

const onMoved = vi.fn();
const onOpenChange = vi.fn();
const sheet = () => (
  <MoveDebtSheet
    open
    move={move}
    counterpartyUserId={2}
    counterpartyName="Sean"
    onOpenChange={onOpenChange}
    onMoved={onMoved}
  />
);
const pick = (name: RegExp) =>
  fireEvent.click(screen.getByRole("radio", { name }));

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Object.assign(state, {
    targets: [lads, ski],
    balances: [],
    isSuccess: false,
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("MoveDebtSheet", () => {
  it("moves the debt to the chosen group", () => {
    render(sheet());
    expect(screen.getByText("Choose a group")).toBeDefined();
    pick(/Ski 2026/);
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Move to Ski 2026"));
    expect(mutate).toHaveBeenCalledWith({
      sourceChatId: 100,
      targetChatId: 300,
      debtorId: 1,
      creditorId: 2,
      amount: 71.79,
      currency: "SGD",
    });
  });

  it("needs no choice when there is one group", () => {
    state.targets = [ski];
    render(sheet());
    expect(screen.getByText("Move to Ski 2026")).toBeDefined();
  });

  it("says what is open there, and what it becomes", () => {
    state.balances = [between(200, -20), between(300, 71.79)];
    render(sheet());
    expect(screen.getByText(/^You owe Sean .*20\.00$/)).toBeDefined();
    pick(/LADS 2026/);
    expect(
      screen.getByText(/^After this, you owe Sean .*91\.79$/)
    ).toBeDefined();
    pick(/Ski 2026/);
    expect(screen.getByText("After this, all square with Sean")).toBeDefined();
  });

  it("does not guess when that group simplifies its debts", () => {
    state.balances = [between(200, -20, true)];
    render(sheet());
    pick(/LADS 2026/);
    expect(screen.queryByText(/After this/)).toBeNull();
    expect(screen.getByText(/where debts are simplified/)).toBeDefined();
  });

  it("says when there is no other group", () => {
    state.targets = [];
    render(sheet());
    expect(
      screen.getByText("You and Sean are not in another group together.")
    ).toBeDefined();
  });

  it("closes only once it has moved", () => {
    const { rerender } = render(sheet());
    pick(/Ski 2026/);
    fireEvent.click(screen.getByText("Move to Ski 2026"));
    act(() => void vi.advanceTimersByTime(5000));
    fireEvent.click(screen.getByText("Close"));
    expect(onOpenChange).not.toHaveBeenCalled();

    state.isSuccess = true;
    rerender(sheet());
    expect(screen.getByText("Moved, safe and sound!")).toBeDefined();
    act(() => void vi.advanceTimersByTime(1500));
    expect(onMoved).toHaveBeenCalledWith(ski);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("comes back when it fails", () => {
    render(sheet());
    pick(/Ski 2026/);
    fireEvent.click(screen.getByText("Move to Ski 2026"));
    act(() => state.options.onError({ message: "Debt is gone" }));
    expect(show).toHaveBeenCalledWith({ title: "Debt is gone" });
    fireEvent.click(screen.getByText("Move to Ski 2026"));
    expect(mutate).toHaveBeenCalledTimes(2);
    expect(onMoved).not.toHaveBeenCalled();
  });
});
