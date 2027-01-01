import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { trpcMock } from "@/test/trpcMock";
import BalanceOptions from "./BalanceOptions";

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
const show = (props: Partial<ComponentProps<typeof BalanceOptions>> = {}) =>
  render(
    <SnackbarProvider>
      <BalanceOptions
        chatId={-100}
        isSimplified={false}
        {...handlers}
        {...props}
      />
    </SnackbarProvider>
  );
const openSheet = async () => {
  fireEvent.click(await screen.findByRole("button", { name: /^Convert/ }));
};
const convert = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Convert JPY to SGD" })
  );
  fireEvent.click(await screen.findByRole("button", { name: "Convert" }));
};

describe("BalanceOptions", () => {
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
    show({ variant: "settings" });
    await openSheet();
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
    show({ variant: "settings" });
    await openSheet();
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
    show({ variant: "settings" });
    await openSheet();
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

  it("always offers both in the settings", () => {
    show({ variant: "settings" });
    expect(
      screen.getByRole("switch", { name: "Simplify debts" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: /^Convert/ })).toBeDefined();
  });

  it("only offers to simplify when the group has no amounts", () => {
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [];
    show({ variant: "settings" });
    expect(
      screen.getByRole("switch", { name: "Simplify debts" })
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: /^Convert/ })).toBeNull();
  });

  describe("beside the heading", () => {
    const debt = (
      debtorId: number,
      creditorId: number,
      amount: number,
      currency = "SGD"
    ) => ({ debtorId, creditorId, amount, currency });
    const given = (debts: ReturnType<typeof debt>[], simplified: number) => {
      trpcMock.queries["chat.getBulkChatDebts"] = { debts };
      trpcMock.queries["chat.getSimplifiedDebtsMultiCurrency"] = {
        simplifiedDebts: Array.from({ length: simplified }, () => ({})),
      };
      trpcMock.queries["currency.getMultipleRates"] = {
        rates: { JPY: { rate: 100 } },
      };
    };
    const ME = 1;

    const tidyUp = () =>
      fireEvent.click(screen.getByRole("button", { name: "Tidy up" }));

    it("says what each one gives, and counts a person once", async () => {
      given([debt(ME, 2, 30), debt(ME, 2, 2850, "JPY"), debt(2, 3, 30)], 1);
      show();
      tidyUp();
      expect(await screen.findByText("1 payment instead of 2")).toBeDefined();
      expect(
        screen.getByRole("button", {
          name: /Convert all to SGD.*2,850 becomes SGD.28\.50/,
        })
      ).toBeDefined();
      expect(
        screen.getByText(/Both change .* for everyone in this group/)
      ).toBeDefined();
    });

    it("is not there when neither changes anything", () => {
      given([debt(ME, 2, 30)], 1);
      const { container } = show();
      expect(container.textContent).toBe("");
    });

    it("names the currency when your amounts go both ways", async () => {
      given([debt(ME, 2, 500, "JPY"), debt(3, ME, 900, "JPY")], 2);
      show();
      tidyUp();
      expect(await screen.findByText("No more JPY")).toBeDefined();
    });

    it("says that debts are simplified, and asks before it undoes it", async () => {
      given([debt(ME, 2, 30)], 1);
      show({ isSimplified: true });
      expect(screen.queryByRole("button", { name: "Tidy up" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Simplified" }));
      fireEvent.click(
        await screen.findByRole("switch", { name: "Simplify debts" })
      );
      expect(
        await screen.findByText(/Disable debt simplification/)
      ).toBeDefined();
    });

    it("explains simplifying before it turns it on", async () => {
      const mutation = trpcMock.onMutation("chat.updateChat");
      given([debt(ME, 2, 30), debt(2, 3, 30)], 1);
      show();
      tidyUp();
      fireEvent.click(
        await screen.findByRole("switch", { name: "Simplify debts" })
      );
      expect(await screen.findByText(/2 payments become 1/)).toBeDefined();
      expect(mutation).not.toHaveBeenCalled();
      fireEvent.click(
        await screen.findByRole("button", { name: "Simplify debts" })
      );
      expect(mutation).toHaveBeenCalledExactlyOnceWith({
        chatId: -100,
        debtSimplificationEnabled: true,
      });
    });
  });
});
