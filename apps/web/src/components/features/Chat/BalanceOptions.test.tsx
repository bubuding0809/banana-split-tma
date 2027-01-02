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
import { setHint } from "../Spaces/tour/tour";
import BalanceChips from "./BalanceChips";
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
const options = (isSimplified = false) => (
  <BalanceOptions chatId={-100} isSimplified={isSimplified} {...handlers} />
);
/** As in the settings. */
const showRows = () => render(<SnackbarProvider>{options()}</SnackbarProvider>);
/** As above the balances. */
const show = (isSimplified = false) =>
  render(
    <SnackbarProvider>
      <BalanceChips isReady note="For everyone">
        {options(isSimplified)}
      </BalanceChips>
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

  it("only shows what simplifying is while the walkthrough points at it", async () => {
    const mutation = trpcMock.onMutation("chat.updateChat", {});
    setHint("simplify");
    show(true);
    fireEvent.click(await screen.findByRole("button", { name: "Simplified" }));
    fireEvent.click(await screen.findByRole("button", { name: "Got it" }));
    setHint(null);
    expect(mutation).not.toHaveBeenCalled();
  });

  it("says what it does, does it, and closes itself", async () => {
    const mutation = trpcMock.onMutation("expense.convertCurrencyBulk", {
      convertedExpenses: 2,
      convertedSettlements: 1,
      convertedTransfers: 0,
    });
    showRows();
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
    showRows();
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
    showRows();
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
    showRows();
    expect(
      screen.getByRole("switch", { name: "Simplify debts" })
    ).toBeDefined();
    expect(screen.getByRole("button", { name: /^Convert/ })).toBeDefined();
  });

  it("only offers to simplify when the group has no amounts", () => {
    trpcMock.queries["currency.getCurrenciesWithBalance"] = [];
    showRows();
    expect(
      screen.getByRole("switch", { name: "Simplify debts" })
    ).toBeDefined();
    expect(screen.queryByRole("button", { name: /^Convert/ })).toBeNull();
  });

  describe("as chips", () => {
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

    const simplify = () => screen.getByRole("button", { name: /^Simplif/ });

    it("says what each one gives, and counts a person once", async () => {
      given([debt(ME, 2, 30), debt(ME, 2, 2850, "JPY"), debt(2, 3, 30)], 1);
      show();
      expect(simplify().textContent).toBe("Simplify21");
      fireEvent.click(
        screen.getByRole("button", { name: "Convert JPY to SGD" })
      );
      expect(await screen.findByText(/Every JPY amount/)).toBeDefined();
    });

    it("stays when there is nothing to simplify, and says that it is off", async () => {
      given([], 0);
      show();
      expect(simplify().textContent).toBe("SimplifyOff");
      fireEvent.click(simplify());
      expect(
        await screen.findByText(/It changes nothing right now/)
      ).toBeDefined();
    });

    it("has no chip to convert when it is all in one currency", async () => {
      given([debt(ME, 2, 30)], 1);
      show();
      expect(screen.getAllByRole("button")).toHaveLength(2);
      fireEvent.click(
        screen.getByRole("button", { name: "All balance options" })
      );
      expect(
        await screen.findByText("No fewer payments right now")
      ).toBeDefined();
      expect(screen.getByText("It is all in SGD")).toBeDefined();
      expect(screen.getByText("For everyone")).toBeDefined();
    });

    it("closes the drawer with all options for the one that is chosen", async () => {
      given([debt(ME, 2, 30), debt(2, 3, 30)], 1);
      show();
      fireEvent.click(
        screen.getByRole("button", { name: "All balance options" })
      );
      fireEvent.click(
        await screen.findByRole("switch", { name: "Simplify debts" })
      );
      expect(await screen.findByText(/2 payments become 1/)).toBeDefined();
      await waitFor(() =>
        expect(screen.queryByText("For everyone")).toBeNull()
      );
    });

    it("says that debts are simplified, and asks before it undoes it", async () => {
      given([debt(ME, 2, 30), debt(2, 3, 30)], 1);
      show(true);
      // What is true now, not what it did.
      expect(simplify().textContent).toBe("Simplified");
      fireEvent.click(simplify());
      expect(
        await screen.findByText(/Disable debt simplification/)
      ).toBeDefined();
    });

    it("explains simplifying before it turns it on", async () => {
      const mutation = trpcMock.onMutation("chat.updateChat");
      given([debt(ME, 2, 30), debt(2, 3, 30)], 1);
      show();
      fireEvent.click(simplify());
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

    it("says in the settings what converting does to your amounts", () => {
      given([debt(ME, 2, 2850, "JPY")], 1);
      showRows();
      expect(screen.getByText(/2,850 becomes SGD.28\.50/)).toBeDefined();
    });

    it("names the currency when your amounts go both ways", () => {
      given([debt(ME, 2, 500, "JPY"), debt(3, ME, 900, "JPY")], 2);
      showRows();
      expect(screen.getByText("No more JPY")).toBeDefined();
    });
  });
});
