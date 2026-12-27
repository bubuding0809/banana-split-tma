import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SettleDebtDrawer from "./SettleDebtDrawer";

const mocks = vi.hoisted(() => ({ settle: vi.fn(), remind: vi.fn() }));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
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
        useMutation: () => ({ mutate: mocks.settle, isPending: false }),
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
  hapticFeedback: { impactOccurred: { ifAvailable: vi.fn() } },
  initData: {},
  useSignal: () => ({ id: 1, firstName: "Robin", username: "robin" }),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: vi.fn() }),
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
      onSettled={vi.fn()}
      chatId={-1}
      member={alex}
      balance={{ currency, amount }}
    />
  );

describe("SettleDebtDrawer", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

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

  it("sends the money to you when they owe, and can remind them", () => {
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
});
