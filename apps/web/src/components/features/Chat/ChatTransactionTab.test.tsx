import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { type RowMoment, setRowMoment, TOSS_MS } from "../Moments/rowMoment";
import ChatTransactionTab from "./ChatTransactionTab";

const ME = 1;
const ALEX = 2;
const mocks = vi.hoisted(() => ({
  search: {} as Record<string, unknown>,
  navigate: vi.fn(),
  deleteExpense: vi.fn(),
  invalidate: vi.fn(),
  expenses: [] as unknown[],
  settlements: [] as unknown[],
  transfers: [] as unknown[],
  recurring: [] as unknown[],
  telegramMember: undefined as unknown,
}));

vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
  useRouter: () => ({ preloadRoute: vi.fn() }),
  useSearch: () => mocks.search,
}));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => {
  const query = (get: () => unknown) => ({
    useQuery: () => ({ data: get(), isLoading: false }),
  });
  // Any `utils.a.b.invalidate()`.
  const utils = new Proxy(
    {},
    {
      get: (_, router) =>
        new Proxy(
          {},
          {
            get: (__, procedure) => ({
              invalidate: () =>
                mocks.invalidate(`${String(router)}.${String(procedure)}`),
              setData: vi.fn(),
              cancel: vi.fn(),
              reset: vi.fn(),
            }),
          }
        ),
    }
  );
  const mutation = (run: (input: unknown) => Promise<unknown>) => ({
    useMutation: (options?: {
      onSuccess?: (result: unknown, input: unknown) => void;
    }) => ({
      isPending: false,
      mutateAsync: async (input: unknown) => {
        const result = await run(input);
        options?.onSuccess?.(result, input);
      },
    }),
  });
  return {
    trpc: {
      useUtils: () => utils,
      expense: {
        getAllExpensesByChat: query(() => mocks.expenses),
        recurring: { list: query(() => mocks.recurring) },
        createExpense: mutation(vi.fn()),
        updateExpense: mutation(vi.fn()),
        deleteExpense: mutation(mocks.deleteExpense),
      },
      settlement: {
        getAllSettlementsByChat: query(() => mocks.settlements),
        deleteSettlement: mutation(vi.fn()),
      },
      debtTransfer: {
        getAllByChat: query(() => mocks.transfers),
        deleteTransfer: mutation(vi.fn()),
      },
      category: { listByChat: query(() => ({ items: [] })) },
      currency: {
        getSupportedCurrencies: query(() => [
          { code: "JPY", name: "Yen", flagEmoji: "🇯🇵", countryCode: "JP" },
        ]),
      },
      telegram: { getChatMember: query(() => mocks.telegramMember) },
      chat: {
        getChat: query(() => ({
          members: [{ id: 2, firstName: "Alex", lastName: "Carter" }],
        })),
      },
    },
  };
});

const date = new Date(2026, 11, 5);
const dates = { date, createdAt: date };
const ramen = {
  id: "ramen",
  chatId: -1,
  description: "Ramen",
  amount: 3000,
  currency: "JPY",
  payerId: ALEX,
  splitMode: "EQUAL",
  categoryId: null,
  recurringTemplateId: null,
  shares: [
    { userId: ALEX, amount: 1500 },
    { userId: ME, amount: 1500 },
  ],
  ...dates,
};
const payment = {
  id: "payment",
  chatId: -1,
  description: null,
  amount: 20,
  currency: "SGD",
  senderId: ME,
  receiverId: ALEX,
  ...dates,
};
const transfer = {
  id: "transfer",
  debtorId: ME,
  creditorId: ALEX,
  amount: 8,
  currency: "SGD",
  direction: "out",
  counterpartChatTitle: "Ski trip",
  sourceChatTitle: "Bali",
  targetChatTitle: "Ski trip",
  description: null,
  ...dates,
};

const tab = (chatId = -1) =>
  render(
    <SnackbarProvider>
      <ChatTransactionTab chatId={chatId} />
    </SnackbarProvider>
  );
/** What the last search update does to the URL. */
const lastSearch = () => mocks.navigate.mock.calls.at(-1)![0].search({});

// The virtual list renders nothing in an element without a size.
const sizes = ["offsetHeight", "offsetWidth"] as const;
const original = sizes.map((key) =>
  Object.getOwnPropertyDescriptor(HTMLElement.prototype, key)
);
beforeAll(() => {
  for (const key of sizes)
    Object.defineProperty(HTMLElement.prototype, key, {
      configurable: true,
      get: () => 700,
    });
});
afterAll(() => {
  sizes.forEach((key, index) =>
    Object.defineProperty(HTMLElement.prototype, key, original[index]!)
  );
});

describe("ChatTransactionTab", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.search = {};
    mocks.expenses = [ramen];
    mocks.settlements = [];
    mocks.transfers = [];
    mocks.recurring = [];
    mocks.telegramMember = undefined;
    mocks.deleteExpense.mockResolvedValue(undefined);
  });
  afterEach(cleanup);

  it("uses the saved name when Telegram does not know a member", () => {
    tab();
    expect(screen.getByText("Alex")).toBeTruthy();
    expect(document.body.textContent).not.toContain("undefined");
  });

  it("prefers the current Telegram name", () => {
    mocks.telegramMember = { user: { first_name: "Lex" } };
    tab();
    expect(screen.getByText("Lex")).toBeTruthy();
  });

  it("shows your share in the currency of the expense", async () => {
    tab();
    fireEvent.click(screen.getByText("Ramen"));
    const share = (await screen.findByText("Your share")).parentElement!;
    expect(share.textContent).toMatch(/JP¥|¥|JPY/);
    expect(share.textContent).not.toContain("$");
    expect(lastSearch()).toMatchObject({ selectedExpense: "ramen" });
  });

  it("opens a linked expense that the filters hide", async () => {
    mocks.search = { selectedExpense: "ramen", categoryFilters: ["food"] };
    tab();
    expect(await screen.findByText("Your share")).toBeTruthy();
    expect(screen.getByText("No matching transactions")).toBeTruthy();
  });

  it("asks before it deletes, then updates the balances", async () => {
    let answer = () => {};
    mocks.deleteExpense.mockReturnValue(
      new Promise<void>((resolve) => (answer = resolve))
    );
    tab();
    fireEvent.click(screen.getByText("Ramen"));
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    expect(mocks.deleteExpense).not.toHaveBeenCalled();

    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      [...dialog.querySelectorAll("button")].find(
        ({ textContent }) => textContent === "Delete"
      )!
    );
    await waitFor(() =>
      expect(mocks.deleteExpense).toHaveBeenCalledWith({ expenseId: "ramen" })
    );
    // Stays in the list until the server answers, and says that it is busy.
    const row = document.querySelector('[data-transaction-id="ramen"]')!;
    expect(row.className).not.toContain("animate-toss");
    expect(screen.getByLabelText("Saving")).toBeTruthy();
    expect(lastSearch().selectedExpense).toBeUndefined();
    const balances = "chat.getDebtorsMultiCurrency";
    expect(mocks.invalidate).not.toHaveBeenCalledWith(balances);

    answer();
    expect(await screen.findByText("Expense deleted")).toBeTruthy();
    // Thrown off the list, and cannot be tapped.
    expect(row.className).toContain("animate-toss");
    expect(row.hasAttribute("inert")).toBe(true);
    expect(mocks.invalidate).toHaveBeenCalledWith(balances);
    const refreshed = "expense.getAllExpensesByChat";
    expect(mocks.invalidate).not.toHaveBeenCalledWith(refreshed);
    await waitFor(
      () => expect(mocks.invalidate).toHaveBeenCalledWith(refreshed),
      { timeout: TOSS_MS + 1000 }
    );
    expect(lastSearch().selectedExpense).toBeUndefined();
  });

  it("puts the row back when deleting fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.deleteExpense.mockRejectedValue(new Error("offline"));
    mocks.search = { selectedExpense: "ramen" };
    tab();
    fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(
      [...dialog.querySelectorAll("button")].find(
        ({ textContent }) => textContent === "Delete"
      )!
    );
    expect(await screen.findByText(/Could not delete/)).toBeTruthy();
    const row = document.querySelector('[data-transaction-id="ramen"]')!;
    expect(row.className).not.toContain("animate-toss");
    expect(row.hasAttribute("inert")).toBe(false);
  });

  it("shows what you borrowed or lent", () => {
    mocks.expenses = [ramen, { ...ramen, id: "sushi", payerId: ME }];
    tab();
    const row = (id: string) =>
      document.querySelector(`[data-transaction-id="${id}"]`)!.textContent;
    expect(row("ramen")).toMatch(
      /^5Sat.*Ramen.*Alex · .*3,000.*1,500.*borrowed/
    );
    expect(row("sushi")).toMatch(/^5Sat.*Ramen.*You · .*3,000.*1,500.*lent/);
  });

  it("shows the amount of an expense that is only yours", () => {
    mocks.expenses = [
      { ...ramen, payerId: ME, shares: [{ userId: ME, amount: 3000 }] },
    ];
    tab();
    expect(
      document.querySelector('[data-transaction-id="ramen"]')!.textContent
    ).toMatch(/3,000.*3,000.*just you/);
  });

  it("shows a date once for the rows of one day", () => {
    const next = new Date(2026, 11, 4);
    mocks.expenses = [
      ramen,
      { ...ramen, id: "sushi" },
      { ...ramen, id: "taxi", date: next, createdAt: next },
    ];
    tab();
    // The ones in the rows are only for screen readers.
    const shown = screen
      .getAllByText(/^(Sat|Fri)$/)
      .filter((day) => !day.parentElement!.className.includes("opacity-0"))
      .map((day) => day.textContent);
    expect(shown).toEqual(["Sat", "Fri"]);
  });

  it("filters from the bar above the list", async () => {
    tab();
    fireEvent.click(screen.getByRole("button", { name: "Involves me" }));
    expect(lastSearch()).toEqual({ relatedOnly: false, showPayments: true });
    fireEvent.click(screen.getByRole("button", { name: "Category" }));
    fireEvent.click(
      await screen.findByRole("checkbox", { name: "Uncategorized" })
    );
    // Payments have no category.
    expect(lastSearch()).toEqual({
      categoryFilters: ["none"],
      showPayments: false,
    });
  });

  it("leaves out what does nothing on your own page", () => {
    const names = ["Involves me", "Show payments"];
    const chips = () =>
      names.filter((name) => screen.queryByRole("button", { name }));
    tab();
    expect(chips()).toEqual(names);
    cleanup();
    tab(ME);
    expect(chips()).toEqual([]);
  });

  it("filters everything by currency, next to the other filters", async () => {
    mocks.settlements = [payment];
    mocks.transfers = [transfer];
    mocks.search = { currencyFilters: ["JPY"], relatedOnly: false };
    tab();
    expect(screen.getByText("Ramen")).toBeTruthy();
    expect(document.querySelectorAll("[data-transaction-id]")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Currency · JPY" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "SGD" }));
    expect(lastSearch()).toEqual({ currencyFilters: ["JPY", "SGD"] });
  });

  it("opens the recurring expenses from the bar, if there are any", () => {
    tab();
    expect(screen.queryByRole("button", { name: /^Recurring/ })).toBeNull();
    cleanup();
    mocks.recurring = [{ id: "a" }, { id: "b" }];
    tab();
    fireEvent.click(
      screen.getByRole("button", { name: "Recurring expenses: 2" })
    );
    expect(mocks.navigate).toHaveBeenLastCalledWith({
      to: "/chat/$chatId/recurring-expenses",
      params: { chatId: "-1" },
    });
  });

  it("has no currency filter when there is only one", () => {
    tab();
    expect(screen.queryByRole("button", { name: /^Currency/ })).toBeNull();
  });

  it("shows payments and transfers", () => {
    mocks.expenses = [];
    mocks.settlements = [payment];
    mocks.transfers = [transfer];
    tab();
    expect(screen.getByText("You paid Alex")).toBeTruthy();
    expect(screen.getByText("Moved to Ski trip")).toBeTruthy();
    expect(screen.getByText("December 2026")).toBeTruthy();
  });

  it("does not call a chat with only transfers empty", () => {
    mocks.expenses = [];
    mocks.transfers = [transfer];
    tab();
    expect(screen.queryByText("No transactions yet")).toBeNull();
    expect(screen.getByText("That’s all the transactions!")).toBeTruthy();
  });

  it("tells an empty chat from one without matches", () => {
    mocks.expenses = [];
    const { unmount } = tab();
    expect(screen.getByText("No transactions yet")).toBeTruthy();
    unmount();

    mocks.expenses = [ramen];
    mocks.search = { categoryFilters: ["base:food"] };
    tab();
    expect(screen.getByText("No matching transactions")).toBeTruthy();
  });

  it("changes the filters, and goes back from the sort options", async () => {
    tab();
    fireEvent.click(screen.getByRole("button", { name: "All filters" }));
    fireEvent.click(
      await screen.findByRole("switch", { name: "Show payments" })
    );
    expect(lastSearch()).toEqual({ showPayments: false });

    fireEvent.click(screen.getByText("Sort options"));
    fireEvent.click(await screen.findByRole("radio", { name: "Oldest first" }));
    expect(lastSearch()).toEqual({ sortOrder: "asc" });
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(await screen.findByText("Jump to date")).toBeTruthy();
  });

  it("jumps to a day and marks its rows", async () => {
    tab();
    fireEvent.click(screen.getByRole("button", { name: "All filters" }));
    fireEvent.click(await screen.findByText("Jump to date"));
    fireEvent.click(await screen.findByRole("button", { name: /December/ }));
    fireEvent.click(await screen.findByText("Sat, Dec 5"));
    const row = document.querySelector('[data-transaction-id="ramen"] button');
    expect(row!.className).toContain("bg-primary/25");
  });
});

describe("a row that something just happened to", () => {
  const showMoment = (moment: RowMoment) => {
    setRowMoment(moment);
    render(
      <SnackbarProvider>
        <ChatTransactionTab chatId={-1} />
      </SnackbarProvider>
    );
  };
  const landing = () => document.querySelector(".animate-land");

  beforeEach(() => {
    mocks.search = {};
    mocks.expenses = [ramen];
    mocks.settlements = [payment];
    mocks.transfers = [];
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    setRowMoment(undefined);
  });

  it.each([ramen, payment])(
    "welcomes a new expense or payment, once",
    ({ id }) => {
      showMoment({ id, kind: "new" });
      expect(landing()?.getAttribute("data-transaction-id")).toBe(id);
      act(() => vi.advanceTimersByTime(1200));
      expect(landing()).toBeNull();
    }
  );

  it("leaves out the welcome when the user is busy before it is there", () => {
    mocks.expenses = [];
    showMoment({ id: "ramen", kind: "new" });
    act(() => vi.advanceTimersByTime(3000));
    fireEvent.pointerDown(document.body);
    cleanup();
    mocks.expenses = [ramen];
    render(
      <SnackbarProvider>
        <ChatTransactionTab chatId={-1} />
      </SnackbarProvider>
    );
    expect(landing()).toBeNull();
  });

  const texts = () =>
    [...document.querySelectorAll(".animate-swap-out")].map(
      ({ textContent }) => textContent
    );
  const before = { ...ramen, type: "expense" } as unknown as NonNullable<
    RowMoment["before"]
  >;

  it("strikes out only what an edit changed", () => {
    mocks.expenses = [{ ...ramen, description: "Ramen dinner" }];
    showMoment({ id: "ramen", kind: "edited", before });
    expect(texts()).toEqual(["Ramen"]);
    expect(screen.getByText("Ramen dinner")).toBeTruthy();
    act(() => vi.advanceTimersByTime(1200));
    expect(texts()).toEqual([]);
    expect(screen.getByText("Ramen dinner")).toBeTruthy();
  });

  it("opens an edited expense that the filters hide", () => {
    mocks.search = { categoryFilters: ["food"] };
    showMoment({ id: "ramen", kind: "edited", before });
    act(() => vi.advanceTimersByTime(100));
    expect(screen.getByText("Your share")).toBeTruthy();
  });
});
