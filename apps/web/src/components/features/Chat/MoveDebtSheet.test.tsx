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
  mutate: vi.fn<(input: { id: string }) => Promise<unknown>>(),
  show: vi.fn(),
  state: {
    targets: [] as unknown[],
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
      },
      debtTransfer: {
        createTransfer: {
          useMutation: () => ({ mutateAsync: mutate }),
        },
      },
      useUtils: () => ({
        debtTransfer: { getAllByChat: invalidate, getCombined: invalidate },
        currency: { getCurrenciesWithBalance: invalidate },
        chat: {
          getBulkChatDebts: invalidate,
          getDebtorsMultiCurrency: invalidate,
          getCreditorsMultiCurrency: invalidate,
          getSimplifiedDebtsMultiCurrency: invalidate,
        },
        expenseShare: {
          getEligibleTransferTargets: invalidate,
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
/** A balance with someone: negative when you owe them. */
const net = (userId: number, name: string, amount: number) => ({
  userId,
  name,
  currency: "SGD",
  net: amount,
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
  state.targets = [lads, ski];
  mutate.mockResolvedValue({});
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("MoveDebtSheet", () => {
  it("moves the debt to the chosen group", () => {
    render(sheet());
    expect(screen.getByText("Which group?")).toBeDefined();
    pick(/Ski 2026/);
    expect(mutate).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Move"));
    expect(mutate).toHaveBeenCalledWith({
      id: expect.any(String),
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
    expect(screen.getByText("Move")).toBeDefined();
  });

  const row = () =>
    screen.getByRole("radio", { checked: true }).closest("label")?.textContent;

  it("shows what is open there, and what it becomes", () => {
    state.targets = [
      { ...lads, now: [net(2, "Sean", -20)], after: [net(2, "Sean", -91.79)] },
      { ...ski, now: [net(2, "Sean", 71.79)], after: [] },
    ];
    render(sheet());
    expect(screen.getByText(/91\.79/).closest("[inert]")).not.toBeNull();
    pick(/LADS 2026/);
    expect(row()).toMatch(/You owe .*20\.00You owe .*91\.79$/);
    pick(/Ski 2026/);
    expect(row()).toMatch(/Owes you .*71\.79All square$/);
  });

  it("shows who has the debt in a group that simplifies", () => {
    state.targets = [
      {
        ...lads,
        now: [net(2, "Sean", 60), net(4, "Kim", -5)],
        after: [net(3, "Alex", -11.79), net(4, "Kim", -5)],
      },
    ];
    render(sheet());
    expect(row()).toMatch(/60\.00You owe Alex .*11\.79$/);
    expect(screen.queryByText(/Kim/)).toBeNull();
  });

  it("says when there is no other group", () => {
    state.targets = [];
    render(sheet());
    expect(
      screen.getByText("You and Sean are not in another group together.")
    ).toBeDefined();
  });

  it("closes only once it has moved", async () => {
    let answer: (value?: unknown) => void = () => {};
    mutate.mockReturnValue(new Promise((resolve) => (answer = resolve)));
    render(sheet());
    pick(/Ski 2026/);
    fireEvent.click(screen.getByText("Move"));
    act(() => void vi.advanceTimersByTime(5000));
    fireEvent.click(screen.getByText("Close"));
    expect(onOpenChange).not.toHaveBeenCalled();

    await act(async () => answer());
    expect(screen.getByText("Moved!")).toBeDefined();
    act(() => void vi.advanceTimersByTime(1500));
    expect(onMoved).toHaveBeenCalledWith(ski);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("comes back when it fails, and cannot move it twice", async () => {
    mutate.mockRejectedValueOnce(new Error("Debt is gone"));
    render(sheet());
    pick(/Ski 2026/);
    fireEvent.click(screen.getByText("Move"));
    await act(async () => {});
    expect(show).toHaveBeenCalledWith({
      title: "Could not move the debt",
      description: "Debt is gone",
    });
    fireEvent.click(screen.getByText("Move"));
    const [first, second] = mutate.mock.calls.map(([{ id }]) => id);
    expect(second).toBe(first);
    expect(onMoved).not.toHaveBeenCalled();
  });
});
