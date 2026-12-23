import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SnackbarProvider } from "@repo/ui/components/snackbar";
import { router } from "@/test/routerMock";
import { backButton, mainButton, secondaryButton } from "@/test/telegramSdk";
import { trpcMock } from "@/test/trpcMock";
import CreateSnapshotPage from "./CreateSnapshotPage";
import EditSnapshotPage from "./EditSnapshotPage";
import SnapshotDetailsModal from "./SnapshotDetailsModal";
import { SnapshotFullPage } from "./SnapshotFullPage";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));
vi.mock("@tanstack/react-router", () => import("@/test/routerMock"));

const expense = (
  id: string,
  payerId: number,
  shares: Record<number, number>,
  day = 5
) => ({
  id,
  chatId: -100,
  creatorId: payerId,
  payerId,
  payer: { id: payerId, firstName: payerId === 1 ? "Robin" : "Alex" },
  description: id,
  amount: Object.values(shares).reduce((sum, amount) => sum + amount, 0),
  currency: "SGD",
  categoryId: null,
  date: new Date(2026, 11, day),
  createdAt: new Date(2026, 11, day),
  shares: Object.entries(shares).map(([userId, amount]) => ({
    userId: Number(userId),
    amount,
  })),
});
const dinner = expense("Dinner", 1, { 1: 10, 2: 20 }, 7);
const taxi = expense("Taxi", 2, { 1: 6, 2: 6 });
const gift = expense("Gift", 2, { 2: 15 });

const show = (page: ReactNode) =>
  render(<SnackbarProvider>{page}</SnackbarProvider>);
const tapMain = () => act(async () => mainButton.tap());
/** Taps the row. */
const tick = (name: string) =>
  fireEvent.click(
    screen.getByRole("checkbox", { name }).closest("label") as HTMLElement
  );

describe("snapshot pages", () => {
  beforeEach(() => {
    router.search = {};
    Object.assign(trpcMock.queries, {
      "chat.getChat": { baseCurrency: "SGD", members: [] },
      "category.listByChat": { items: [] },
      "telegram.getChatMember": { user: { first_name: "Alex" } },
      "expense.getExpenseByChat": [taxi, dinner, gift],
      "snapshot.getDetails": {
        id: "s1",
        chatId: -100,
        title: "Trip",
        expenses: [dinner, taxi, gift],
      },
    });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    trpcMock.reset();
    for (const button of [mainButton, secondaryButton, backButton])
      button.reset();
  });

  it("says what is missing, then creates", async () => {
    const create = trpcMock.onMutation("snapshot.create");
    show(<CreateSnapshotPage chatId={-100} />);
    await tapMain();
    expect(screen.getByText("A title is required")).toBeDefined();
    expect(screen.getByText("Pick at least one expense")).toBeDefined();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: " Trip " },
    });
    tick("Taxi");
    expect(screen.getByText("1 selected")).toBeDefined();
    await tapMain();
    await waitFor(() => expect(router.leave).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({
      creatorId: 1,
      chatId: -100,
      title: "Trip",
      expenseIds: ["Taxi"],
    });
    expect(trpcMock.invalidated).toContain("snapshot.getByChat");
  });

  it("shows what each expense means for me, newest first", () => {
    show(<CreateSnapshotPage chatId={-100} />);
    const rows = screen
      .getAllByRole("checkbox")
      .slice(1)
      .map((row) => row.closest("[data-day]")?.textContent);
    expect(rows[0]).toMatch(/Dinner.*You · 7 Dec.*20\.00lent/);
    expect(rows[1]).toMatch(/Taxi.*Alex · 5 Dec.*6\.00borrowed/);
    expect(rows[2]).toMatch(/Gift.*Alex · .*15\.00 · 5 Dec.*unrelated/);
  });

  it("selects all and none", () => {
    show(<CreateSnapshotPage chatId={-100} />);
    tick("Select all expenses");
    expect(screen.getByText("3 selected")).toBeDefined();
    tick("Select all expenses");
    expect(screen.queryByText(/selected$/)).toBeNull();
  });

  it("keeps the form when saving fails", async () => {
    trpcMock.mutations["snapshot.create"] = () => {
      throw new Error("offline");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    show(<CreateSnapshotPage chatId={-100} />);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Trip" },
    });
    tick("Taxi");
    await tapMain();
    expect(
      await screen.findByText("Could not create the snapshot")
    ).toBeDefined();
    expect(router.leave).not.toHaveBeenCalled();
    expect(mainButton.params.isEnabled).toBe(true);
  });

  it("keeps edits when the snapshot loads again", async () => {
    const update = trpcMock.onMutation("snapshot.update");
    const page = (
      <SnackbarProvider>
        <EditSnapshotPage chatId={-100} snapshotId="s1" />
      </SnackbarProvider>
    );
    const { rerender } = render(page);
    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: "Bali" },
    });
    tick("Gift");
    trpcMock.queries["snapshot.getDetails"] = {
      ...(trpcMock.queries["snapshot.getDetails"] as object),
    };
    rerender(
      <SnackbarProvider>
        <EditSnapshotPage chatId={-100} snapshotId="s1" />
      </SnackbarProvider>
    );
    await tapMain();
    expect(update).toHaveBeenCalledWith({
      snapshotId: "s1",
      chatId: -100,
      title: "Bali",
      expenseIds: ["Dinner", "Taxi"],
    });
  });

  it("saves once on a double tap, without an expense deleted since", async () => {
    const update = trpcMock.onMutation("snapshot.update");
    trpcMock.queries["expense.getExpenseByChat"] = [taxi, dinner];
    show(<EditSnapshotPage chatId={-100} snapshotId="s1" />);
    expect(screen.getByText("2 selected")).toBeDefined();
    await act(async () => {
      mainButton.tap();
      mainButton.tap();
    });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ expenseIds: ["Dinner", "Taxi"] })
    );
  });

  it("lists only my expenses in the details, and deletes", async () => {
    const remove = trpcMock.onMutation("snapshot.delete");
    const close = vi.fn();
    show(
      <SnapshotDetailsModal
        open
        chatId={-100}
        snapshotId="s1"
        onOpenChange={close}
      />
    );
    expect(await screen.findByText("5–7 Dec 2026")).toBeDefined();
    expect(screen.getByText("3 expenses")).toBeDefined();
    expect(screen.getByText("Dinner")).toBeDefined();
    expect(screen.queryByText("Gift")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const buttons = await screen.findAllByRole("button", { name: "Delete" });
    await act(async () => fireEvent.click(buttons.at(-1)!));
    await waitFor(() => expect(close).toHaveBeenCalledWith(false));
    expect(remove).toHaveBeenCalledWith({ snapshotId: "s1" });
  });

  it("says when sharing failed", async () => {
    trpcMock.mutations["snapshot.shareSnapshotMessage"] = () => {
      throw new Error("offline");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    show(
      <SnapshotDetailsModal
        open
        chatId={-100}
        snapshotId="s1"
        onOpenChange={() => {}}
      />
    );
    fireEvent.click(await screen.findByRole("button", { name: "Share" }));
    const buttons = await screen.findAllByRole("button", { name: "Share" });
    await act(async () => fireEvent.click(buttons.at(-1)!));
    expect(
      await screen.findByText("Could not share the snapshot")
    ).toBeDefined();
  });

  it("charts my share by category and by date", () => {
    show(<SnapshotFullPage chatId={-100} snapshotId="s1" />);
    expect(
      screen.getByRole("button", { name: /Uncategorized.*2 expenses · 100%/ })
    ).toBeDefined();
    fireEvent.click(screen.getByRole("tab", { name: /Date/ }));
    expect(router.search.view).toBe("date");
    expect(
      screen.getByRole("button", { name: /7 Dec.*1 expense · 63%/ })
    ).toBeDefined();
  });
});
