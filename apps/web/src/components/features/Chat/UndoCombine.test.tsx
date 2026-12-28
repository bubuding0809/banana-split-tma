import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import UndoCombine from "./UndoCombine";

const { mutate, show, invalidate, state } = vi.hoisted(() => ({
  mutate: vi.fn(),
  show: vi.fn(),
  invalidate: vi.fn(),
  state: {
    data: null as null | { batchId: string; count: number; canUndo: boolean },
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
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show }),
}));
vi.mock("@/utils/trpc", () => {
  // Any query of any router can be invalidated.
  const router = new Proxy(
    {},
    { get: (_, key) => (key === "invalidate" ? invalidate : { invalidate }) }
  );
  return {
    trpc: {
      debtTransfer: {
        getCombined: { useQuery: () => ({ data: state.data }) },
        undoCombine: {
          useMutation: (options: typeof state.options) => {
            state.options = options;
            return { mutate, isPending: false };
          },
        },
      },
      useUtils: () => new Proxy({}, { get: () => router }),
    },
  };
});

beforeEach(() => {
  vi.clearAllMocks();
  state.data = { batchId: "b1", count: 4, canUndo: true };
});
afterEach(cleanup);

describe("UndoCombine", () => {
  it("undoes all in one tap", () => {
    const onUndone = vi.fn();
    render(<UndoCombine batchId="b1" onUndone={onUndone} />);
    expect(screen.getByText("The 4 transfers that you combined")).toBeTruthy();
    fireEvent.click(screen.getByRole("button"));
    expect(mutate).toHaveBeenCalledWith({ batchId: "b1" });
    state.options.onSuccess();
    expect(onUndone).toHaveBeenCalledOnce();
    expect(invalidate).toHaveBeenCalled();
  });

  it("says why on a transfer when the balances changed", () => {
    state.data!.canUndo = false;
    render(<UndoCombine batchId="b1" />);
    expect(screen.getByText("Balances changed since")).toBeTruthy();
    expect(screen.getByRole("button").hasAttribute("disabled")).toBe(true);
  });

  it("is not in the way on the page when there is nothing to undo", () => {
    state.data!.canUndo = false;
    expect(render(<UndoCombine />).container.innerHTML).toBe("");
    state.data = null;
    expect(render(<UndoCombine />).container.innerHTML).toBe("");
  });

  it("shows the reason when the server refuses", () => {
    render(<UndoCombine batchId="b1" />);
    state.options.onError({ message: "The balances changed since." });
    expect(show).toHaveBeenCalledWith({ title: "The balances changed since." });
  });
});
