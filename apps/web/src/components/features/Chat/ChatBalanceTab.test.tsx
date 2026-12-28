import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ChatBalanceTab from "./ChatBalanceTab";

const { state } = vi.hoisted(() => ({
  state: { me: 1, viaUserId: undefined as number | undefined },
}));

vi.mock("@telegram-apps/sdk-react", () => ({
  initData: { user: undefined },
  useSignal: () => ({ id: state.me }),
  hapticFeedback: { selectionChanged: { ifAvailable: vi.fn() } },
}));
vi.mock("@repo/wrapped/Banana", () => ({
  default: () => null,
  preloadBanana: vi.fn(),
  prefersCalm: () => true,
}));
vi.mock("@/components/ui/MemberAvatar", () => ({ default: () => null }));
vi.mock("./ConvertCurrenciesCell", () => ({ default: () => null }));
vi.mock("./MultiCurrencyBalanceModal", () => ({ default: () => null }));
vi.mock("@/utils/trpc", () => {
  const people = ["Alex", "Sam", "Kim"].map((firstName, i) => ({
    id: i + 1,
    firstName,
    lastName: null,
    username: null,
  }));
  const query = (data?: unknown) => ({
    useQuery: () => ({ data, status: "success", isFetching: false }),
  });
  return {
    trpc: {
      telegram: { getChatMember: query() },
      currency: {
        getSupportedCurrencies: query([]),
        getCurrentRate: query(),
      },
      chat: {
        getDebtorsMultiCurrency: query([]),
        getCreditorsMultiCurrency: query([]),
        getChat: query({ baseCurrency: "SGD" }),
        getSimplifiedDebtsMultiCurrency: {
          // Alex owes Kim. Sam can be between them.
          useQuery: () => ({
            data: {
              simplifiedDebts: [
                {
                  fromUserId: 1,
                  toUserId: 3,
                  balances: [
                    { currency: "SGD", amount: 10, viaUserId: state.viaUserId },
                  ],
                },
              ],
              chatMembers: people,
            },
            status: "success",
            isFetching: false,
          }),
        },
      },
    },
  };
});

afterEach(cleanup);

describe("why a simplified debt is with this person", () => {
  const show = (me: number, viaUserId?: number) => {
    Object.assign(state, { me, viaUserId });
    render(<ChatBalanceTab chatId={-1} isSimplified />);
  };

  it("is there for who owes", () => {
    show(1, 2);
    expect(screen.getByText("You owe Kim")).toBeTruthy();
    expect(screen.getByText("You owed Sam, and Sam owed them")).toBeTruthy();
  });

  it("is there for who is owed", () => {
    show(3, 2);
    expect(screen.getByText("Alex owes you")).toBeTruthy();
    expect(screen.getByText("They owed Sam, and Sam owed you")).toBeTruthy();
  });

  it("is not there when nobody is between them", () => {
    show(1);
    expect(screen.getByText("You owe Kim")).toBeTruthy();
    expect(screen.queryByText(/ owed /)).toBeNull();
  });
});
