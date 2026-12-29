import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trpcCache } from "@/test/trpcCache";
import { readFormDraft } from "@/utils/formDraft";
import { setRowMoment, TOSS_MS, useRowMoment } from "../Moments/rowMoment";
import { useSaveState } from "../Saving/pendingChanges";
import type { SnapshotContents } from "./aggregations/computeSnapshotAggregations";
import { useSnapshotAggregations } from "./hooks/useSnapshotAggregations";
import { useChatSnapshots } from "./pendingSnapshots";
import { editSnapshotDraftKey, useSaveSnapshot } from "./useSaveSnapshot";

const mocks = vi.hoisted(() => ({ show: vi.fn(), navigate: vi.fn() }));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcCache"));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));

const CHAT = -1;
const expense = (id: string, share: number) => ({
  id,
  description: id,
  date: new Date(2026, 11, 5),
  amount: share * 2,
  currency: "SGD",
  payerId: 2,
  categoryId: null,
  shares: [
    { userId: 1, amount: share },
    { userId: 2, amount: share },
  ],
});
const taxi = expense("Taxi", 6);
const dinner = expense("Dinner", 10);
const payer = { id: 2, firstName: "Alex" };
const trip = {
  id: "trip",
  chatId: CHAT,
  title: "Trip",
  expenses: [{ ...taxi, payer }],
};
const never = () => new Promise(() => {});

/** The list, and the numbers of one snapshot. */
const open = async (id = "trip") => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  trpcCache.client = client;
  Object.assign(trpcCache.calls, {
    "snapshot.getByChat": async () => [trip],
    "snapshot.getDetails": async () => trip,
    "chat.getChat": async () => ({ baseCurrency: "SGD", members: [payer] }),
    "category.listByChat": async () => ({ items: [], hasCustomOrder: false }),
  });
  client.setQueryData(["expense.getExpenseByChat"], [taxi, dinner]);
  client.setQueryData(["chat.getChat"], {
    baseCurrency: "SGD",
    members: [payer],
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const page = renderHook(
    () => ({
      titles: useChatSnapshots(CHAT).snapshots?.map(({ title }) => title),
      share: useSnapshotAggregations(id).aggregations?.userShareInBase,
      state: useSaveState(id),
      moment: useRowMoment(),
    }),
    { wrapper }
  ).result;
  await waitFor(() => expect(page.current.titles).toEqual(["Trip"]));
  await waitFor(() => expect(page.current.share).toBe(6));
  const form = renderHook(() => useSaveSnapshot(CHAT), { wrapper });
  const save = form.result.current;
  form.unmount();
  return { page, save };
};
const all = { title: "All", expenseIds: ["Taxi", "Dinner"] };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
  trpcCache.calls = {};
  setRowMoment(undefined);
});

it("shows a new snapshot with its numbers before the server answers", async () => {
  const { page, save } = await open("new");
  let answer: (value: unknown) => void = () => {};
  const create = vi.fn(() => new Promise((resolve) => (answer = resolve)));
  trpcCache.calls["snapshot.create"] = create;
  await act(async () => void save.create(all, "new"));
  expect(page.current).toMatchObject({
    titles: ["All", "Trip"],
    share: 16,
    state: "saving",
    moment: { id: "new", kind: "new" },
  });
  expect(create).toHaveBeenCalledWith({
    id: "new",
    creatorId: 1,
    chatId: CHAT,
    ...all,
  });

  trpcCache.calls["snapshot.getByChat"] = never;
  trpcCache.calls["snapshot.getDetails"] = never;
  await act(async () =>
    answer({
      ...trip,
      id: "new",
      title: "All",
      expenses: [taxi, dinner].map((e) => ({ ...e, payer })),
    })
  );
  expect(page.current).toMatchObject({ titles: ["All", "Trip"], share: 16 });
});

it("shows an edit at once, and takes it back when saving fails", async () => {
  const { page, save } = await open();
  let fail: (error: Error) => void = () => {};
  trpcCache.calls["snapshot.update"] = () =>
    new Promise((_, reject) => (fail = reject));
  await act(async () => void save.update("trip", all));
  expect(page.current).toMatchObject({ titles: ["All"], share: 16 });
  await act(async () => fail(new Error("Server is down")));
  expect(page.current).toMatchObject({
    titles: ["Trip"],
    share: 6,
    state: undefined,
  });
  expect(readFormDraft(editSnapshotDraftKey("trip"))).toEqual(all);
  expect(mocks.show).toHaveBeenCalledWith(
    expect.objectContaining({ description: "Server is down", timeout: 0 })
  );
});

it("does not offer to try again what was already saved", async () => {
  const { save } = await open();
  trpcCache.calls["snapshot.create"] = async () => {
    throw TRPCClientError.from({
      error: { message: "Taken", code: -32009, data: { code: "CONFLICT" } },
    });
  };
  await act(() => save.create(all, "twice"));
  expect(mocks.show).toHaveBeenCalledOnce();
  expect(mocks.show).toHaveBeenCalledWith(
    expect.objectContaining({ title: "This snapshot was already saved" })
  );
});

it("only lets a deleted snapshot go once the server says so", async () => {
  const { page, save } = await open();
  let answer: (value: unknown) => void = () => {};
  trpcCache.calls["snapshot.delete"] = () =>
    new Promise((resolve) => (answer = resolve));
  vi.useFakeTimers();
  await act(async () => void save.remove(trip as SnapshotContents));
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(page.current).toMatchObject({ titles: ["Trip"], state: "saving" });
  trpcCache.calls["snapshot.getByChat"] = never;
  await act(async () => {
    answer({});
    await vi.advanceTimersByTimeAsync(0);
  });
  expect(page.current.moment?.kind).toBe("deleted");
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(page.current).toMatchObject({ titles: [], state: undefined });
});
