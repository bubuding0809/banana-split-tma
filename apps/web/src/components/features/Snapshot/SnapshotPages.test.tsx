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
import { saveFormDraft } from "@/utils/formDraft";
import CreateSnapshotPage from "./CreateSnapshotPage";
import EditSnapshotPage from "./EditSnapshotPage";
import { setPendingSnapshot } from "./pendingSnapshots";
import { SnapshotFullPage } from "./SnapshotFullPage";
import SnapshotPage from "./SnapshotPage";
import { addSnapshotDraftKey } from "./useSaveSnapshot";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));
vi.mock("@/hooks/useLeaveToChat", () => ({ useLeaveToChat: () => vi.fn() }));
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
      "snapshot.getByChat": [
        {
          id: "s1",
          title: "Trip",
          expenses: [dinner, taxi, gift],
        },
      ],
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
    // A deleted one is still on its way off the list.
    setPendingSnapshot("s1", undefined);
    trpcMock.reset();
    for (const button of [mainButton, secondaryButton, backButton])
      button.reset();
  });

  it("says what is missing, then creates", async () => {
    const create = trpcMock.onMutation("snapshot.create", { id: "s2" });
    show(<CreateSnapshotPage chatId={-100} />);
    await tapMain();
    expect(screen.getByText("Pick at least one expense")).toBeDefined();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByRole("textbox"), {
      target: { value: " Trip " },
    });
    tick("Taxi");
    expect(screen.getByText("1 of 3")).toBeDefined();
    expect(mainButton.params.text).toBe("Take snapshot · 1 expense");
    await tapMain();
    await waitFor(() => expect(router.leave).toHaveBeenCalled());
    expect(create).toHaveBeenCalledWith({
      id: expect.any(String),
      creatorId: 1,
      chatId: -100,
      title: "Trip",
      expenseIds: ["Taxi"],
    });
    await waitFor(() =>
      expect(trpcMock.invalidated).toContain("snapshot.getByChat")
    );
  });

  it("names itself after its dates when nobody does", async () => {
    const create = trpcMock.onMutation("snapshot.create", { id: "s2" });
    show(<CreateSnapshotPage chatId={-100} />);
    fireEvent.click(screen.getByRole("button", { name: "Everything" }));
    expect(screen.getByPlaceholderText("5–7 Dec 2026")).toBeDefined();
    await tapMain();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: "5–7 Dec 2026",
        expenseIds: ["Taxi", "Dinner", "Gift"],
      })
    );
  });

  it("adds up my share while I pick, a day at a time", () => {
    show(<CreateSnapshotPage chatId={-100} />);
    expect(
      screen
        .getAllByRole("checkbox")
        .map((row) => row.getAttribute("aria-label"))
    ).toEqual(["Dinner", "Taxi", "Gift"]);
    fireEvent.click(screen.getByRole("button", { name: /Select Sat, 5 Dec/ }));
    expect(screen.getByText("2 of 3")).toBeDefined();
    expect(screen.getByText(/6\.00/, { selector: ".text-body" })).toBeDefined();
    tick("Dinner");
    expect(
      screen.getByText(/16\.00/, { selector: ".text-body" })
    ).toBeDefined();
    fireEvent.click(screen.getByRole("button", { name: /Clear Sat, 5 Dec/ }));
    expect(screen.getByText("1 of 3")).toBeDefined();
  });

  it("picks everything and nothing", () => {
    show(<CreateSnapshotPage chatId={-100} />);
    const everything = screen.getByRole("button", { name: "Everything" });
    fireEvent.click(everything);
    expect(screen.getByText("3 of 3")).toBeDefined();
    expect(everything.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(everything);
    expect(screen.getByText("0 of 3")).toBeDefined();
  });

  it("opens again with what could not be saved, under the same ID", async () => {
    const create = trpcMock.onMutation("snapshot.create", { id: "s2" });
    saveFormDraft(addSnapshotDraftKey(-100, "s2"), {
      title: "Bali",
      expenseIds: ["Taxi"],
    });
    show(<CreateSnapshotPage chatId={-100} retry="s2" />);
    expect(screen.getByText("1 of 3")).toBeDefined();
    await tapMain();
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "s2",
        title: "Bali",
        expenseIds: ["Taxi"],
      })
    );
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
    expect(screen.getByText("2 of 2")).toBeDefined();
    await act(async () => {
      mainButton.tap();
      mainButton.tap();
    });
    expect(update).toHaveBeenCalledTimes(1);
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ expenseIds: ["Dinner", "Taxi"] })
    );
  });

  it("shows a snapshot at a glance, and opens it", () => {
    show(<SnapshotPage chatId={-100} />);
    const card = screen.getByRole("button", { name: /Trip/ });
    expect(card.textContent).toMatch(/5–7 Dec 2026 · 3 expenses/);
    expect(card.textContent).toMatch(/16\.00 your share/);
    fireEvent.click(card);
    expect(router.leave).toHaveBeenCalledWith(
      expect.objectContaining({
        params: { chatId: "-100", snapshotId: "s1" },
      })
    );
  });

  it("deletes, then goes back to the list", async () => {
    const remove = trpcMock.onMutation("snapshot.delete");
    show(<SnapshotFullPage chatId={-100} snapshotId="s1" />);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    const buttons = await screen.findAllByRole("button", { name: "Delete" });
    await act(async () => fireEvent.click(buttons.at(-1)!));
    await waitFor(() =>
      expect(router.leave).toHaveBeenCalledWith(
        expect.objectContaining({ to: "/chat/$chatId/snapshots" })
      )
    );
    expect(remove).toHaveBeenCalledWith({ snapshotId: "s1" });
  });

  it("says when sharing failed", async () => {
    trpcMock.mutations["snapshot.shareSnapshotMessage"] = () => {
      throw new Error("offline");
    };
    vi.spyOn(console, "error").mockImplementation(() => {});
    show(<SnapshotFullPage chatId={-100} snapshotId="s1" />);
    fireEvent.click(screen.getByRole("button", { name: "Share" }));
    const buttons = await screen.findAllByRole("button", { name: "Share" });
    await act(async () => fireEvent.click(buttons.at(-1)!));
    expect(
      await screen.findByText("Could not share the snapshot")
    ).toBeDefined();
  });

  it("breaks my share down by category, day and person", () => {
    show(<SnapshotFullPage chatId={-100} snapshotId="s1" />);
    expect(screen.getByText(/your share of/).textContent).toMatch(/57\.00/);
    const category = screen.getByRole("button", {
      name: /Uncategorized.*100% · 2 items/,
    });
    // Only what the user has a share in.
    fireEvent.click(category);
    expect(screen.getByText("Dinner")).toBeDefined();
    expect(screen.queryByText("Gift")).toBeNull();

    fireEvent.click(screen.getByRole("tab", { name: "Day" }));
    expect(router.search.view).toBe("date");
    expect(
      screen.getByRole("button", { name: /Monday.*63% · 1 item/ })
    ).toBeDefined();

    fireEvent.click(screen.getByRole("tab", { name: "People" }));
    const [alex, you] = screen.getAllByText(/^Paid /);
    expect(alex!.textContent).toMatch(/27\.00/);
    expect(you!.textContent).toMatch(/30\.00/);
  });
});
