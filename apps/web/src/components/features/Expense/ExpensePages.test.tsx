import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { router } from "@/test/routerMock";
import { backButton, mainButton, secondaryButton } from "@/test/telegramSdk";
import { trpcMock } from "@/test/trpcMock";
import AddExpensePage from "./AddExpensePage";
import EditExpensePage from "./EditExpensePage";
import { setPendingExpense } from "./pendingExpenses";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));
vi.mock("@/hooks/useStartParams", () => ({
  default: () => ({ chat_type: "g" }),
}));

vi.mock("@tanstack/react-router", () => import("@/test/routerMock"));
const rollout = vi.hoisted(() => ({
  hasSuggestedCategory: vi.fn(() => false),
}));
vi.mock("./suggestRollout", () => rollout);

const CHAT = -100;
const chat = { baseCurrency: "SGD", timezone: "Asia/Tokyo", threadId: null };
const members = [
  { id: 1, firstName: "Robin", lastName: null, username: "robin" },
  { id: 2, firstName: "Alex", lastName: "Carter", username: null },
  { id: 3, firstName: "Sam", lastName: "Wilson", username: "sam" },
];
const showAdd = () =>
  render(
    <SnackbarProvider>
      <AddExpensePage chatId={CHAT} />
    </SnackbarProvider>
  );
const showEdit = () =>
  render(
    <SnackbarProvider>
      <EditExpensePage chatId={CHAT} expenseId="ramen" />
    </SnackbarProvider>
  );
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const tap = (button: { tap: () => void }) => act(async () => button.tap());
const fillAmount = async (amount = "30") => {
  type("Amount", amount);
  type("Description", "Ramen");
  await tap(mainButton);
};
const goToSplit = async (amount?: string) => {
  await fillAmount(amount);
  await tap(mainButton);
};
const chooseMode = (name: RegExp) =>
  fireEvent.click(screen.getByRole("radio", { name }));

describe("expense form", () => {
  beforeEach(() => {
    router.search = {
      prevTab: "balance",
      currentFormStep: 0,
      membersExpanded: false,
    };
    Object.assign(trpcMock.queries, {
      "chat.getChat": chat,
      "chat.getMembers": members,
      "category.listByChat": {
        items: [
          { id: "base:food", emoji: "🍜", title: "Food", kind: "base" },
          { id: "base:other", emoji: "📦", title: "Other", kind: "base" },
        ],
      },
      "currency.getSupportedCurrencies": [
        {
          code: "SGD",
          name: "Singapore Dollar",
          symbol: "$",
          countryCode: "sg",
          flagEmoji: "🇸🇬",
        },
      ],
    });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    trpcMock.reset();
    sessionStorage.clear();
    for (const button of [mainButton, secondaryButton, backButton])
      button.reset();
  });

  it("saves an equal split and starts empty the next time", async () => {
    const create = trpcMock.onMutation("expense.createExpense");
    showAdd();
    expect(mainButton.params.text).toBe("Next »");
    expect(secondaryButton.isVisible()).toBe(false);
    await goToSplit();
    expect(mainButton.params.text).toBe("Save 🚀");
    expect(screen.getByText("3 members selected")).toBeDefined();

    fireEvent.click(screen.getByText("@sam"));
    await tap(mainButton);
    await waitFor(() => expect(router.leave).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        chatId: CHAT,
        payerId: 1,
        amount: 30,
        description: "Ramen",
        splitMode: "EQUAL",
        participantIds: [1, 2],
        customSplits: undefined,
        currency: "SGD",
      })
    );
    expect(router.leave).toHaveBeenCalledWith(
      expect.objectContaining({
        search: {
          title: "",
          selectedTab: "transaction",
          selectedCurrency: "SGD",
        },
      })
    );

    cleanup();
    router.search = { ...router.search, currentFormStep: 0 };
    showAdd();
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("");
  });

  it.each([
    ["follows the group's new currency", "", "JPY"],
    ["keeps the currency that an amount was typed in", "30", "SGD"],
  ])("%s", async (_name, typedBefore, currency) => {
    const create = trpcMock.onMutation("expense.createExpense");
    const { rerender } = showAdd();
    if (typedBefore) type("Amount", typedBefore);
    trpcMock.queries["chat.getChat"] = { ...chat, baseCurrency: "JPY" };
    rerender(
      <SnackbarProvider>
        <AddExpensePage chatId={CHAT} />
      </SnackbarProvider>
    );
    await goToSplit();
    await tap(mainButton);
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ amount: 30, currency })
    );
  });

  it("says what is missing before it goes on", async () => {
    showAdd();
    await tap(mainButton);
    expect(router.search.currentFormStep).toBe(0);
    // One thing at a time, from the top.
    expect(screen.getByRole("alert").textContent).toBe("How much was it?");
    expect(document.activeElement).toBe(screen.getByLabelText("Amount"));
    // Typing fixes the first problem, which must not move the cursor.
    type("Amount", "1");
    expect(document.activeElement).toBe(screen.getByLabelText("Amount"));
    await tap(mainButton);
    expect(document.activeElement).toBe(screen.getByLabelText("Description"));
    await fillAmount("0");
    expect(router.search.currentFormStep).toBe(0);
    await fillAmount("12.5");
    expect(router.search.currentFormStep).toBe(1);
  });

  it("has something to say about each choice, one at a time", async () => {
    trpcMock.queries["currency.getSupportedCurrencies"] = [
      {
        code: "SGD",
        name: "Singapore Dollar",
        flagEmoji: "",
        countryCode: "SG",
      },
      { code: "JPY", name: "Japanese Yen", flagEmoji: "", countryCode: "JP" },
    ];
    trpcMock.queries["category.listByChat"] = {
      items: [{ id: "base:food", kind: "base", emoji: "🍜", title: "Food" }],
    };
    showAdd();
    const said = () => screen.getByRole("status").textContent;

    fireEvent.click(screen.getByText("Singapore Dollar"));
    fireEvent.click(await screen.findByRole("radio", { name: /Yen/ }));
    expect(said()).toBe("We usually use SGD");

    fireEvent.click(screen.getByText("Pick a category"));
    fireEvent.click(await screen.findByRole("button", { name: /Food/ }));
    expect(said()).toBe("Yum!");

    fireEvent.click(screen.getByText("Repeat"));
    fireEvent.click(await screen.findByText("Monthly"));
    expect(said()).toBe("On repeat, got it!");
    expect(screen.getByText(/^Next one: /)).toBeDefined();

    // What is missing goes first.
    await tap(mainButton);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("alert").textContent).toBe("How much was it?");
  });

  it("goes back a step, then to the chat, and keeps the draft", async () => {
    showAdd();
    await fillAmount();
    await tap(secondaryButton);
    expect(router.search.currentFormStep).toBe(0);
    await tap(backButton);
    expect(router.leave).toHaveBeenCalledWith(
      expect.objectContaining({ search: { selectedTab: "balance", title: "" } })
    );
    cleanup();
    showAdd();
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("30");
  });

  it("offers what was typed again when saving fails", async () => {
    trpcMock.mutations["expense.createExpense"] = () => {
      throw new Error("Server is down");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    showAdd();
    await goToSplit();
    await tap(mainButton);
    expect(await screen.findByText("Server is down")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    const { to, search } = router.leave.mock.lastCall![0];
    expect(to).toBe("/chat/$chatId/add-expense");

    // A new one is not mixed up with it.
    cleanup();
    router.search = { ...router.search, currentFormStep: 0 };
    showAdd();
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("");
    cleanup();
    router.search = { ...router.search, retry: search.retry };
    showAdd();
    expect(screen.getByLabelText<HTMLInputElement>("Amount").value).toBe("30");
  });

  it("leaves before the server answers, and saves once", async () => {
    const create = trpcMock.onMutation(
      "expense.createExpense",
      new Promise(() => {})
    );
    showAdd();
    await goToSplit();
    await tap(mainButton);
    expect(router.leave).toHaveBeenCalledOnce();
    await tap(mainButton);
    expect(create).toHaveBeenCalledOnce();
    act(() => {
      const { id } = create.mock.calls[0]![0] as { id: string };
      setPendingExpense(id, undefined);
    });
  });

  it("shows the picked payer while the list is folded", async () => {
    showAdd();
    await fillAmount();
    fireEvent.click(screen.getByText("Select from 2 members"));
    fireEvent.click(screen.getByRole("radio", { name: /Alex Carter/ }));
    fireEvent.click(screen.getByText("Hide 2 members"));
    expect(screen.getAllByRole("radio")).toHaveLength(2);
    expect(
      screen
        .getByRole("radio", { name: /Alex Carter/ })
        .getAttribute("aria-checked")
    ).toBe("true");
  });

  it("splits by shares, and asks before throwing that away", async () => {
    const create = trpcMock.onMutation("expense.createExpense");
    showAdd();
    await goToSplit();
    // Everyone was added by the app, so there is nothing to lose yet.
    chooseMode(/Shares/);
    expect(screen.queryByRole("alertdialog")).toBeNull();

    await tap(mainButton);
    expect(screen.getByText("Pick at least one person")).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: "Add @robin" }));
    fireEvent.click(screen.getByRole("button", { name: "Add Alex Carter" }));
    fireEvent.click(
      within(
        screen.getByRole("group", { name: "Shares for Alex Carter" })
      ).getByRole("button", { name: "Increase" })
    );
    expect(screen.getByText("Total shares: 3")).toBeDefined();

    chooseMode(/Exact/);
    const dialog = await screen.findByRole("alertdialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    await tap(mainButton);
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        splitMode: "SHARES",
        participantIds: [1, 2],
        customSplits: [
          { userId: 1, amount: 1 },
          { userId: 2, amount: 2 },
        ],
      })
    );
  });

  it("only saves exact amounts that add up", async () => {
    const create = trpcMock.onMutation("expense.createExpense");
    showAdd();
    await goToSplit();
    chooseMode(/Exact/);
    const drawer = await screen.findByRole("dialog");
    // Telegram's buttons would lie over the drawer.
    expect(mainButton.isVisible()).toBe(false);
    fireEvent.click(within(drawer).getByRole("button", { name: "@robin" }));
    fireEvent.click(within(drawer).getByRole("button", { name: "@sam" }));
    fireEvent.click(within(drawer).getByRole("button", { name: /Done/ }));
    await waitFor(() => expect(mainButton.isVisible()).toBe(true));

    await tap(mainButton);
    expect(screen.getByText("Everyone needs an amount")).toBeDefined();
    type("Amount for @robin", "10.10");
    type("Amount for @sam", "10");
    expect(screen.getByText(/^It should total .*30/)).toBeDefined();
    type("Amount for @sam", "19.90");
    expect(screen.getByText("Amounts balanced")).toBeDefined();
    await tap(mainButton);
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        splitMode: "EXACT",
        participantIds: [1, 3],
        customSplits: [
          { userId: 1, amount: 10.1 },
          { userId: 3, amount: 19.9 },
        ],
      })
    );
  });

  it("saves a repeating expense in the chat's timezone", async () => {
    const create = trpcMock.onMutation("expense.createExpenseWithRecurrence");
    showAdd();
    fireEvent.click(screen.getByRole("button", { name: /Repeat/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Monthly" }));
    await waitFor(() => expect(mainButton.isVisible()).toBe(true));
    await goToSplit();
    await tap(mainButton);
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({
      expense: expect.objectContaining({ description: "Ramen" }),
      recurrence: expect.objectContaining({
        frequency: "MONTHLY",
        interval: 1,
        timezone: "Asia/Tokyo",
      }),
    });
  });

  it("keeps the category empty until one is picked, and saves it", async () => {
    const create = trpcMock.onMutation("expense.createExpense");
    showAdd();
    type("Description", "Ramen");
    fireEvent.click(screen.getByRole("button", { name: /Pick a category/ }));
    const drawer = await screen.findByRole("dialog");
    expect(mainButton.isVisible()).toBe(false);
    fireEvent.click(within(drawer).getByRole("button", { name: /Food/ }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Food/ })).toBeDefined()
    );
    await waitFor(() => expect(mainButton.isVisible()).toBe(true));
    await goToSplit();
    await tap(mainButton);
    await waitFor(() => expect(create).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({ categoryId: "base:food" })
    );
  });

  describe("for an account with suggested categories", () => {
    const pause = () =>
      act(() => new Promise((resolve) => setTimeout(resolve, 700)));
    beforeEach(() => rollout.hasSuggestedCategory.mockReturnValue(true));
    afterEach(() => rollout.hasSuggestedCategory.mockReturnValue(false));

    it("follows the description, and saves what it suggests", async () => {
      const create = trpcMock.onMutation("expense.createExpense");
      const suggest = trpcMock.onMutation("category.suggest", {
        categoryId: "base:food",
      });
      showAdd();
      type("Description", "Ram");
      type("Description", "Ramen");
      await pause();
      expect(suggest).toHaveBeenCalledOnce();
      expect(suggest).toHaveBeenCalledWith({
        chatId: CHAT,
        description: "Ramen",
      });
      expect(screen.getByRole("button", { name: /Food.*Auto/ })).toBeDefined();

      // Not sure about the new words, so the old guess goes too.
      suggest.mockReturnValue({ categoryId: null });
      type("Description", "Something");
      await pause();
      expect(screen.getByText("Pick a category")).toBeDefined();

      // Also arrives after the user has moved on.
      suggest.mockReturnValue({ categoryId: "base:other" });
      await goToSplit();
      await pause();
      await tap(mainButton);
      await waitFor(() => expect(create).toHaveBeenCalled());
      expect(create).toHaveBeenCalledWith(
        expect.objectContaining({ categoryId: "base:other" })
      );
      expect(create.mock.calls[0]![0]).not.toHaveProperty("categoryBy");
    });

    it("leaves a choice alone, also the choice to have none", async () => {
      const suggest = trpcMock.onMutation("category.suggest", {
        categoryId: "base:food",
      });
      showAdd();
      type("Description", "Ramen");
      await pause();
      fireEvent.click(screen.getByRole("button", { name: "Clear category" }));
      type("Description", "Ramen again");
      await pause();
      expect(screen.getByText("Pick a category")).toBeDefined();
      expect(suggest).toHaveBeenCalledOnce();
    });

    it("drops an answer that comes after a choice", async () => {
      let answer = (_: unknown) => {};
      trpcMock.mutations["category.suggest"] = () =>
        new Promise((resolve) => (answer = resolve));
      showAdd();
      type("Description", "Ramen");
      await pause();
      fireEvent.click(screen.getByRole("button", { name: /Pick a category/ }));
      const drawer = await screen.findByRole("dialog");
      fireEvent.click(within(drawer).getByRole("button", { name: /Other/ }));
      await act(async () => answer({ categoryId: "base:food" }));
      expect(screen.queryByText("Food")).toBeNull();
      expect(screen.queryByText("Auto")).toBeNull();
    });

    it("stays empty when it fails", async () => {
      trpcMock.mutations["category.suggest"] = () => {
        throw new Error("down");
      };
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      showAdd();
      type("Description", "Ramen");
      await pause();
      expect(screen.getByText("Pick a category")).toBeDefined();
      expect(warn).toHaveBeenCalledOnce();
      warn.mockRestore();
    });
  });

  it("updates a saved expense without repeating", async () => {
    trpcMock.queries["expense.getExpenseDetails"] = {
      id: "ramen",
      amount: 30,
      description: "Ramen",
      date: new Date(2026, 11, 5),
      payerId: 2,
      currency: "SGD",
      splitMode: "EXACT",
      categoryId: null,
      participants: [{ id: 1 }, { id: 2 }],
      shares: [
        { userId: 1, amount: 10 },
        { userId: 2, amount: 20 },
      ],
    };
    const update = trpcMock.onMutation("expense.updateExpense");
    showEdit();
    expect(screen.queryByText("Repeat")).toBeNull();
    type("Description", "Ramen dinner");
    await tap(mainButton);
    expect(
      screen
        .getByRole("radio", { name: /Alex Carter/ })
        .getAttribute("aria-checked")
    ).toBe("true");
    await tap(mainButton);
    expect(mainButton.params.text).toBe("Update 🚀");
    // The saved amounts are not thrown away without asking.
    fireEvent.click(screen.getByRole("radio", { name: /Equal/ }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await tap(mainButton);
    await waitFor(() => expect(router.leave).toHaveBeenCalled());
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        expenseId: "ramen",
        description: "Ramen dinner",
        payerId: 2,
        categoryId: null,
        customSplits: [
          { userId: 1, amount: 10 },
          { userId: 2, amount: 20 },
        ],
      })
    );
    expect(sessionStorage.length).toBe(0);
    // To its row in the list, which shows what changed.
    expect(router.leave).toHaveBeenCalledWith(
      expect.objectContaining({
        search: { title: "", selectedTab: "transaction" },
      })
    );
  });

  it("can leave while the expense is loading", async () => {
    showEdit();
    expect(screen.getByText("Loading expense...")).toBeDefined();
    await tap(backButton);
    expect(router.leave).toHaveBeenCalled();
  });
});
