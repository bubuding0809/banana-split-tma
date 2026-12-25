import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, renderHook } from "@testing-library/react";
import { trpcMock } from "@/test/trpcMock";
import { me } from "@/test/telegramSdk";
import { useGroupBalances } from "./useGroupBalances";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const { queries } = trpcMock;
const summaryOf = (isSimplified = false) =>
  renderHook(() => useGroupBalances(-1, "SGD", isSimplified)).result.current
    .summary;

beforeEach(() => {
  trpcMock.reset();
  queries["chat.getDebtorsMultiCurrency"] = [
    {
      id: 2,
      balances: [
        { currency: "SGD", amount: 20 },
        { currency: "JPY", amount: 1000 },
      ],
    },
  ];
  queries["chat.getCreditorsMultiCurrency"] = [
    { id: 3, balances: [{ currency: "SGD", amount: -5 }] },
  ];
});
afterEach(() => cleanup());

describe("useGroupBalances", () => {
  it("converts every balance to the group's currency", () => {
    queries["currency.getMultipleRates"] = { rates: { JPY: { rate: 100 } } };
    expect(summaryOf()).toEqual({
      nets: [20, 10, -5],
      isLoading: false,
      converted: true,
      unavailable: false,
    });
  });

  it("waits for the rates", () => {
    expect(summaryOf()).toMatchObject({ isLoading: true, unavailable: false });
  });

  it("has no total when a rate is missing", () => {
    queries["currency.getMultipleRates"] = { rates: {} };
    expect(summaryOf()).toMatchObject({ isLoading: false, unavailable: true });
  });

  it("needs no rates for one currency, and follows simplified debts", () => {
    queries["chat.getSimplifiedDebtsMultiCurrency"] = {
      simplifiedDebts: [
        {
          fromUserId: me.id,
          toUserId: 2,
          balances: [{ currency: "SGD", amount: 7 }],
        },
        {
          fromUserId: 3,
          toUserId: 2,
          balances: [{ currency: "SGD", amount: 99 }],
        },
      ],
      chatMembers: [
        { id: 2, firstName: "Alex" },
        { id: 3, firstName: "Sam" },
      ],
    };
    expect(summaryOf(true)).toEqual({
      nets: [-7],
      isLoading: false,
      converted: false,
      unavailable: false,
    });
  });
});
