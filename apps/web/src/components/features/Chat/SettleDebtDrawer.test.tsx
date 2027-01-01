import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SAVE_TIMEOUT_MS } from "../Saving/saveInTime";
import SettleDebtDrawer from "./SettleDebtDrawer";

const mocks = vi.hoisted(() => ({
  settle: vi.fn<(input: { id: string }) => Promise<unknown>>(),
  remind: vi.fn(),
  show: vi.fn(),
  onSettled: vi.fn(),
  invalidate: vi.fn(async () => {}),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      chat: {
        getDebtorsMultiCurrency: { invalidate: mocks.invalidate },
        getCreditorsMultiCurrency: { invalidate: mocks.invalidate },
        getSimplifiedDebtsMultiCurrency: { invalidate: mocks.invalidate },
        getBulkChatDebts: { invalidate: mocks.invalidate },
      },
    }),
    chat: {
      getChat: {
        useQuery: () => ({
          data: { baseCurrency: "SGD", title: "Bali", threadId: undefined },
        }),
      },
    },
    currency: {
      getCurrentRate: {
        useQuery: () => ({ data: { rate: 100 }, status: "success" }),
      },
    },
    user: {
      getUser: { useQuery: () => ({ data: { phoneNumber: "+6590000000" } }) },
    },
    settlement: {
      createSettlement: {
        useMutation: () => ({ mutateAsync: mocks.settle }),
      },
    },
    telegram: {
      sendDebtReminderMessage: {
        useMutation: () => ({ mutate: mocks.remind, isPending: false }),
      },
    },
  },
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: { ifAvailable: vi.fn() },
    notificationOccurred: { ifAvailable: vi.fn() },
  },
  initData: {},
  useSignal: () => ({ id: 1, firstName: "Robin", username: "robin" }),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: any) => children,
  DrawerFooter: ({ children }: any) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({ open, children }: any) => (open ? children : null),
}));
vi.mock("./DifferentAmountCell", () => ({ DifferentAmountCell: () => null }));
vi.mock("./MoveDebtSheet", () => ({ MoveDebtSheet: () => null }));
vi.mock("./PayNowQR", () => ({ default: () => <span>PayNow</span> }));

const alex = { id: 2, firstName: "Alex", username: "alex" } as any;
const drawer = (currency: string, amount: number) =>
  render(
    <SettleDebtDrawer
      open
      onOpenChange={vi.fn()}
      onSettled={mocks.onSettled}
      chatId={-1}
      member={alex}
      balance={{ currency, amount }}
    />
  );

describe("SettleDebtDrawer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.settle.mockResolvedValue({});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("sends the money from you when you owe", () => {
    drawer("SGD", -12.5);
    expect(screen.getByText("PayNow")).toBeTruthy();
    expect(screen.queryByText(/Remind/)).toBeNull();
    fireEvent.click(screen.getByText(/Settled/));
    expect(mocks.settle).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 12.5,
        senderId: 1,
        receiverId: 2,
        creditorName: "Alex",
        creditorUsername: "alex",
        debtorName: "Robin",
      })
    );
  });

  it("sends the money to you when they owe, and can remind them", async () => {
    drawer("SGD", 12.5);
    expect(screen.queryByText("PayNow")).toBeNull();
    expect(screen.queryByText(/Copy Phone/)).toBeNull();
    fireEvent.click(screen.getByText(/Settled/));
    expect(mocks.settle).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 12.5,
        senderId: 2,
        receiverId: 1,
        creditorName: "Robin",
        creditorUsername: "robin",
        debtorName: "Alex",
      })
    );
    await waitFor(() => expect(mocks.onSettled).toHaveBeenCalled());
    fireEvent.click(screen.getByText(/Remind/));
    expect(mocks.remind).toHaveBeenCalledWith(
      expect.objectContaining({ debtorUserId: 2, amount: 12.5 })
    );
  });

  it("shows a foreign amount in the base currency, with one symbol", () => {
    drawer("JPY", 1000);
    expect(
      screen.getByText("or SGD 10.00".replace(" ", "\u0020"), {
        normalizer: (text) => text.replace(/\u00a0/g, " "),
      })
    ).toBeTruthy();
  });

  it("does not wait forever, and cannot settle it twice", async () => {
    vi.useFakeTimers();
    mocks.settle.mockReturnValueOnce(new Promise(() => {}));
    drawer("SGD", -12.5);
    fireEvent.click(screen.getByText(/Settled/));
    await act(() => vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS));
    expect(mocks.show.mock.calls[0]![0].description).toMatch(/No connection/);
    expect(mocks.invalidate).toHaveBeenCalled();
    expect(mocks.onSettled).not.toHaveBeenCalled();
    vi.useRealTimers();

    // The first try did arrive.
    mocks.settle.mockRejectedValueOnce(
      TRPCClientError.from({
        error: { message: "Taken", code: -32009, data: { code: "CONFLICT" } },
      })
    );
    fireEvent.click(screen.getByText(/Settled/));
    await waitFor(() => expect(mocks.onSettled).toHaveBeenCalledOnce());
    const [first, second] = mocks.settle.mock.calls.map(([{ id }]) => id);
    expect(second).toBe(first);

    // The same amount later is another debt.
    fireEvent.click(screen.getByText(/Settled/));
    await waitFor(() => expect(mocks.onSettled).toHaveBeenCalledTimes(2));
    expect(mocks.settle.mock.calls[2]![0].id).not.toBe(first);
  });
});
