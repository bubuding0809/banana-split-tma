import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import BalanceChips from "./BalanceChips";
import CombineDebts from "./CombineDebts";
import { setHint } from "../Spaces/tour/tour";

const { mutate, undoAll, refetch, reset, show, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  undoAll: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
  show: vi.fn(),
  state: {
    plan: { moves: [] as unknown[], parts: [] as unknown[] },
    isSuccess: false,
    options: {} as {
      onSuccess: () => void;
      onError: (error: { message: string }) => void;
    },
  },
}));

vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: { ifAvailable: vi.fn() },
    notificationOccurred: { ifAvailable: vi.fn() },
  },
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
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
  default: ({ open, children }: { open: boolean; children: ReactNode }) =>
    open && <div role="dialog">{children}</div>,
}));
vi.mock("@/components/ui/MemberAvatar", () => ({ default: () => null }));
vi.mock("./MovePicture", () => ({ GroupAvatar: () => null }));
vi.mock("./UndoCombine", () => ({
  default: () => null,
  useRefreshCombined: () => vi.fn(),
  useUndoCombine: (onUndone: () => void) => ({
    mutate: (input: unknown) => {
      undoAll(input);
      onUndone();
    },
  }),
}));
vi.mock("@/utils/trpc", () => {
  return {
    trpc: {
      debtTransfer: {
        getCombinePlan: { useQuery: () => ({ data: state.plan, refetch }) },
        combineDebts: {
          useMutation: (options: typeof state.options) => {
            state.options = options;
            return {
              mutate,
              reset,
              isSuccess: state.isSuccess,
              data: state.isSuccess ? { batchId: "b1" } : undefined,
            };
          },
        },
      },
    },
  };
});

const debt = (chatId: number, chatTitle: string, net: number) => ({
  userId: 2,
  name: "Alex",
  chatId,
  chatTitle,
  currency: "SGD",
  net,
});
const moves = [{ amount: 30 }];
const plan = {
  moves,
  parts: [
    {
      before: [debt(-1, "Bali", -30), debt(-2, "Lunch", 10)],
      after: [debt(-2, "Lunch", -20)],
    },
  ],
};
const onCombined = vi.fn();
const view = () => <CombineDebts onCombined={onCombined} />;

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  state.plan = plan;
  state.isSuccess = false;
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CombineDebts", () => {
  it("shows nothing when there is nothing to gain", () => {
    state.plan = { moves: [], parts: [] };
    expect(render(view()).container.innerHTML).toBe("");
  });

  it("is a chip that opens the same drawer", () => {
    render(
      <BalanceChips isReady>
        <CombineDebts asChip onCombined={onCombined} />
      </BalanceChips>
    );
    const chip = screen.getByRole("button", { name: "Combine 2 to 1" });
    fireEvent.click(chip);
    expect(screen.getByRole("dialog").textContent).toContain("You and Alex");
  });

  it("changes nothing when the walkthrough points at it", () => {
    setHint("combine");
    render(view());
    fireEvent.click(screen.getByText("Combine 2 debts into 1"));
    setHint(null);
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(mutate).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("says what goes together, then does exactly that", () => {
    const { rerender } = render(view());
    fireEvent.click(screen.getByText("Combine 2 debts into 1"));
    const dialog = screen.getByRole("dialog");
    expect(dialog.textContent).toContain("You and Alex");
    expect(dialog.textContent).toContain("BaliYou oweSGD\u00a030.00");
    expect(dialog.textContent).toContain("LunchOwes youSGD\u00a010.00");
    expect(dialog.textContent).toContain("LunchYou oweSGD\u00a020.00");

    fireEvent.click(
      screen.getAllByRole("button", { name: "Combine 2 debts into 1" }).at(-1)!
    );
    expect(mutate).toHaveBeenCalledWith({
      counterpartyUserId: undefined,
      moves,
    });

    state.isSuccess = true;
    act(() => state.options.onSuccess());
    rerender(view());
    expect(onCombined).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Done!" }));
    expect(onCombined).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("undoes all of it, and offers it again", () => {
    const { rerender } = render(view());
    fireEvent.click(screen.getByText("Combine 2 debts into 1"));
    expect(screen.queryByRole("button", { name: "Undo all" })).toBeNull();
    state.isSuccess = true;
    rerender(view());
    fireEvent.click(screen.getByRole("button", { name: "Undo all" }));
    expect(undoAll).toHaveBeenCalledWith({ batchId: "b1" });
    expect(reset).toHaveBeenCalledOnce();
    expect(screen.getByRole("dialog")).toBeTruthy();
  });

  it("gives many people a line each, with the debts behind a tap", () => {
    const [part] = plan.parts;
    const sam = { ...debt(-1, "Bali", 5), userId: 3, name: "Sam" };
    state.plan = {
      moves,
      parts: [part, { before: [sam, { ...sam, chatId: -2 }], after: [sam] }],
    };
    render(view());
    fireEvent.click(screen.getByText("Combine 4 debts into 2"));
    const alex = screen.getByRole("button", { name: /Alex/ });
    expect(alex.textContent).toContain("2 debts become 1");
    expect(alex.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(alex);
    expect(alex.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByRole("button", { name: /Sam/ })).toBeTruthy();
  });

  it("says when nothing is left", () => {
    state.plan = { moves, parts: [{ ...plan.parts[0]!, after: [] }] };
    render(view());
    fireEvent.click(screen.getByText("Clear 2 debts"));
    expect(screen.getByText("All square")).toBeTruthy();
  });

  it("closes and looks again when the balances changed", () => {
    render(view());
    fireEvent.click(screen.getByText("Combine 2 debts into 1"));
    act(() => state.options.onError({ message: "The balances just changed." }));
    expect(show).toHaveBeenCalledWith({ title: "The balances just changed." });
    expect(refetch).toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
