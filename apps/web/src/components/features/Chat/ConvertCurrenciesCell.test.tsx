import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import ConvertCurrenciesCell from "./ConvertCurrenciesCell";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const currency = (code: string, name: string, countryCode: string) => ({
  code,
  name,
  flagEmoji: "",
  countryCode,
});
const SGD = currency("SGD", "Singapore Dollar", "SG");
const JPY = currency("JPY", "Japanese Yen", "JP");

const show = () =>
  render(
    <SnackbarProvider>
      <ConvertCurrenciesCell chatId={-100} />
    </SnackbarProvider>
  );
const openSheet = () =>
  fireEvent.click(screen.getByRole("button", { name: /Convert currencies/ }));
const convert = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Convert JPY to SGD" })
  );
  fireEvent.click(await screen.findByRole("button", { name: "Convert" }));
};

describe("ConvertCurrenciesCell", () => {
  beforeEach(() => {
    trpcMock.queries["chat.getChat"] = { baseCurrency: "SGD", threadId: 7 };
    trpcMock.queries["currency.getSupportedCurrencies"] = [SGD, JPY];
    trpcMock.queries["currency.getCurrentRate"] = { rate: 0.01 };
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [
      { currency: SGD, debtors: [], creditors: [] },
      {
        currency: JPY,
        debtors: [{ id: 2, balance: 1000 }],
        creditors: [{ id: 3, balance: -3500 }],
      },
    ];
  });
  afterEach(() => {
    cleanup();
    trpcMock.reset();
  });

  it("shows what it does to my balance, and then does it", async () => {
    const mutation = trpcMock.onMutation("expense.convertCurrencyBulk", {
      convertedExpenses: 2,
      convertedSettlements: 1,
      convertedTransfers: 0,
    });
    show();
    openSheet();
    expect(await screen.findByText("1 SGD = 100 JPY today")).toBeDefined();
    expect(screen.getAllByText("You owe")).toHaveLength(2);
    expect(screen.getByText(/2,500\.00/)).toBeDefined();
    expect(screen.getByText(/25\.00/)).toBeDefined();
    expect(mutation).not.toHaveBeenCalled();

    await convert();
    expect(
      await screen.findByText("Bye JPY, hello SGD!", undefined, {
        timeout: 2000,
      })
    ).toBeDefined();
    expect(
      screen.getByText("2 expenses and 1 payment converted")
    ).toBeDefined();
    expect(mutation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        chatId: -100,
        fromCurrency: "JPY",
        toCurrency: "SGD",
        threadId: 7,
        sendNotification: true,
      })
    );
  });

  it("goes back to the choice when it fails", async () => {
    trpcMock.mutations["expense.convertCurrencyBulk"] = () => {
      throw new Error("Server is down");
    };
    show();
    openSheet();
    await convert();
    expect(await screen.findByText("Server is down")).toBeDefined();
    expect(
      screen.getByRole("button", { name: "Convert JPY to SGD" })
    ).toBeDefined();
  });

  it("is not there when everything is in the usual currency", () => {
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [
      { currency: SGD, debtors: [], creditors: [] },
    ];
    show();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
