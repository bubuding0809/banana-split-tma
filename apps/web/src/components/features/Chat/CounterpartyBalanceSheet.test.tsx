import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CounterpartyBalanceSheet } from "./CounterpartyBalanceSheet";

const HOUR = 3_600_000;
const show = vi.fn();
const nudge = vi.fn();
let nudgeOptions: {
  onSuccess: (data: { nudgeCooldownUntil: number }) => void;
  onError: (error: { message: string }) => void;
};

vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: { ifAvailable: vi.fn() },
    notificationOccurred: { ifAvailable: vi.fn() },
  },
  initData: {},
  useSignal: () => ({ id: 1 }),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show }),
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: React.ReactNode }) => children,
  DrawerFooter: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/ui/MemberAvatar", () => ({ default: () => null }));
vi.mock("./CombineDebts", () => ({ default: () => null }));
vi.mock("./MoveDebtSheet", () => ({ MoveDebtSheet: () => null }));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    user: { getUser: { useQuery: () => ({ data: undefined }) } },
    expenseShare: {
      settleAllWithUser: {
        useMutation: () => ({ mutate: vi.fn(), isPending: false }),
      },
      nudgeCounterparty: {
        useMutation: (options: typeof nudgeOptions) => {
          nudgeOptions = options;
          return { mutate: nudge, isPending: false };
        },
      },
    },
  },
}));

const alex = {
  userId: 2,
  firstName: "Alex",
  lastName: "Carter",
  hasStartedBot: true,
  nudgeCooldownUntil: null as number | null,
  totalBaseNet: 10,
  groups: [],
};
const open = (changes: Partial<typeof alex> = {}) =>
  render(
    <CounterpartyBalanceSheet
      open
      counterparty={{ ...alex, ...changes }}
      baseCurrency="SGD"
      currencyMap={new Map()}
      onOpenChange={() => {}}
      onAfterMutate={() => {}}
      onSettled={() => {}}
    />
  );

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("nudge", () => {
  it("sends one, then counts down until the next", () => {
    open();
    fireEvent.click(screen.getByText("Nudge 👋"));
    expect(nudge).toHaveBeenCalledWith({ counterpartyUserId: 2 });

    act(() =>
      nudgeOptions.onSuccess({ nudgeCooldownUntil: Date.now() + 24 * HOUR })
    );
    expect(show).toHaveBeenCalledWith({ title: "Reminder sent 👋" });
    expect(screen.getByText("⏳ 24:00:00")).toBeDefined();
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText("⏳ 23:59:59")).toBeDefined();
  });

  it("explains the wait instead of sending again", () => {
    open({ nudgeCooldownUntil: Date.now() + 2 * HOUR });
    fireEvent.click(screen.getByText("⏳ 02:00:00"));
    expect(nudge).not.toHaveBeenCalled();
    expect(show).toHaveBeenCalledWith({
      title: "Already nudged · try again in 2h",
    });
  });

  it("shows why it failed", () => {
    open();
    act(() => nudgeOptions.onError({ message: "chat not found" }));
    expect(show).toHaveBeenCalledWith({ title: "chat not found" });
    expect(screen.getByText("Nudge 👋")).toBeDefined();
  });

  it("is only for people who owe you and have started the bot", () => {
    open({ hasStartedBot: false });
    expect(screen.queryByText("Nudge 👋")).toBeNull();
    cleanup();
    open({ totalBaseNet: -10 });
    expect(screen.queryByText("Nudge 👋")).toBeNull();
  });
});
