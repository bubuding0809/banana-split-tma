import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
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

const handlers = {
  onStart: vi.fn(),
  onFailed: vi.fn(),
  onConverted: vi.fn(),
};
const show = () =>
  render(
    <SnackbarProvider>
      <ConvertCurrenciesCell chatId={-100} {...handlers} />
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
    vi.clearAllMocks();
  });

  it("says what it does, does it, and closes itself", async () => {
    const mutation = trpcMock.onMutation("expense.convertCurrencyBulk", {
      convertedExpenses: 2,
      convertedSettlements: 1,
      convertedTransfers: 0,
    });
    show();
    openSheet();
    expect(await screen.findByText(/Every JPY amount/)).toBeDefined();
    // No amounts or rates.
    expect(screen.getByRole("dialog").textContent).not.toMatch(/\d/);
    expect(mutation).not.toHaveBeenCalled();

    await convert();
    expect(
      await screen.findByText("Bye JPY, hello SGD!", undefined, {
        timeout: 2000,
      })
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
    expect(handlers.onStart).toHaveBeenCalledOnce();
    await waitFor(() => expect(handlers.onConverted).toHaveBeenCalledOnce(), {
      timeout: 2500,
    });
    expect(handlers.onConverted.mock.calls[0]?.[0]).toEqual({
      from: "JPY",
      to: "SGD",
    });
  });

  it("goes back to the choice when it fails", async () => {
    trpcMock.mutations["expense.convertCurrencyBulk"] = () => {
      throw new Error("Server is down");
    };
    show();
    openSheet();
    await convert();
    expect(await screen.findByText("Server is down")).toBeDefined();
    expect(handlers.onFailed).toHaveBeenCalledOnce();
    expect(handlers.onConverted).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Convert JPY to SGD" })
    ).toBeDefined();
  });

  it("asks what to convert the usual currency into", async () => {
    const mutation = trpcMock.onMutation("expense.convertCurrencyBulk", {
      convertedExpenses: 1,
      convertedSettlements: 0,
      convertedTransfers: 0,
    });
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [
      { currency: SGD, debtors: [], creditors: [] },
    ];
    show();
    openSheet();
    fireEvent.click(
      await screen.findByRole("button", { name: "Choose a currency" })
    );
    fireEvent.click(await screen.findByText("Japanese Yen"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Convert SGD to JPY" })
    );
    fireEvent.click(await screen.findByRole("button", { name: "Convert" }));
    expect(mutation).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ fromCurrency: "SGD", toCurrency: "JPY" })
    );
  });

  it("is not there when the group has no amounts", () => {
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [];
    show();
    expect(screen.queryByRole("button")).toBeNull();
  });
});
