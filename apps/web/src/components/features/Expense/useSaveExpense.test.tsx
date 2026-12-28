import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { closingBehavior } from "@/test/telegramSdk";
import type { ExpenseTransaction } from "@/types/transaction.types";
import { setRowMoment, TOSS_MS, useRowMoment } from "../Moments/rowMoment";
import { useChatExpenses, useIsExpenseSaving } from "./pendingExpenses";
import { useSaveExpense } from "./useSaveExpense";

const mocks = vi.hoisted(() => ({
  show: vi.fn(),
  navigate: vi.fn(),
  invalidateBalances: vi.fn(),
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  client: undefined as unknown,
}));

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("../Chat/TransactionDetailsParts", () => ({
  useInvalidateChatBalances: () => mocks.invalidateBalances,
}));
// A real cache, because the order in which answers arrive matters here.
vi.mock("@/utils/trpc", () => {
  const cache = (name: string) => {
    const queryKey = [name];
    const client = () => mocks.client as QueryClient;
    return {
      getData: () => client().getQueryData(queryKey),
      setData: (_: unknown, update: (all: unknown) => unknown) =>
        client().setQueryData(queryKey, update),
      cancel: () => client().cancelQueries({ queryKey }),
      invalidate: () => client().invalidateQueries({ queryKey }),
      reset: () => client().resetQueries({ queryKey }),
    };
  };
  const mutation = (mutationFn: (input: unknown) => Promise<unknown>) => ({
    useMutation: () => useMutation({ mutationFn }),
  });
  const utils = {
    expense: {
      getAllExpensesByChat: cache("all"),
      getExpenseByChat: cache("byChat"),
      getExpenseDetails: cache("details"),
    },
  };
  return {
    trpc: {
      useUtils: () => utils,
      expense: {
        getAllExpensesByChat: {
          useQuery: () => useQuery({ queryKey: ["all"], queryFn: mocks.list }),
        },
        createExpense: mutation(mocks.create),
        updateExpense: mutation(mocks.update),
        deleteExpense: mutation(mocks.remove),
      },
    },
  };
});

const CHAT = -1;
const input = {
  chatId: CHAT,
  creatorId: 1,
  payerId: 1,
  description: "Sushi",
  amount: 30,
  currency: "SGD",
  date: new Date(2026, 11, 5),
  splitMode: "EQUAL" as const,
  participantIds: [1, 2],
  customSplits: undefined,
  categoryId: null,
};
const ramen = { ...input, id: "ramen", description: "Ramen", type: "expense" };

const later = () => {
  let resolve: (value?: unknown) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const open = async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.client = client;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const list = renderHook(
    () => ({
      names: useChatExpenses(CHAT).expenses?.map((e) => e.description),
      others: useChatExpenses(-2).expenses?.map((e) => e.description),
      saving: useIsExpenseSaving("ramen"),
      moment: useRowMoment(),
    }),
    { wrapper }
  ).result;
  await waitFor(() => expect(list.current.names).toEqual(["Ramen"]));
  // On its own page, which goes away.
  const form = renderHook(() => useSaveExpense(CHAT), { wrapper });
  const save = form.result.current;
  form.unmount();
  return { list, save };
};

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  mocks.list.mockResolvedValue([ramen]);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
  setRowMoment(undefined);
});

it("shows a new expense at once, and keeps it when saved", async () => {
  const answer = later();
  mocks.create.mockReturnValue(answer.promise);
  const { list, save } = await open();
  act(() => void save.create(input, {}));
  expect(list.current.names).toEqual(["Sushi", "Ramen"]);
  expect(list.current.others).toEqual(["Ramen"]);
  expect(list.current.moment?.kind).toBe("new");
  expect(mocks.invalidateBalances).not.toHaveBeenCalled();
  expect(closingBehavior.enableConfirmation.ifAvailable).toHaveBeenCalled();

  // A refresh from before the save does not take it away.
  await act(() => (mocks.client as QueryClient).refetchQueries());
  expect(list.current.names).toEqual(["Sushi", "Ramen"]);

  const { id } = mocks.create.mock.calls[0]![0] as { id: string };
  expect(id).toBe(list.current.moment?.id);
  mocks.list.mockReturnValue(later().promise);
  await act(async () => answer.resolve());
  expect(list.current.names).toEqual(["Sushi", "Ramen"]);
  expect(mocks.invalidateBalances).toHaveBeenCalledOnce();
  expect(
    closingBehavior.disableConfirmation.ifAvailable
  ).toHaveBeenCalledOnce();
});

it("ignores a list that was on its way before the save", async () => {
  const { list, save } = await open();
  const old = later();
  mocks.list.mockReturnValueOnce(old.promise);
  act(() => void (mocks.client as QueryClient).refetchQueries());
  mocks.list.mockReturnValue(later().promise);
  mocks.create.mockResolvedValue({});
  await act(() => save.create(input, {}));
  await act(async () => old.resolve([ramen]));
  expect(list.current.names).toEqual(["Sushi", "Ramen"]);
});

it("takes a new expense back when saving fails", async () => {
  mocks.create.mockRejectedValue(new Error("Server is down"));
  const { list, save } = await open();
  await act(() => save.create(input, { description: "Sushi" }));
  expect(list.current.names).toEqual(["Ramen"]);
  expect(list.current.moment).toBeUndefined();
  expect(mocks.invalidateBalances).not.toHaveBeenCalled();
  expect(mocks.show).toHaveBeenCalledWith(
    expect.objectContaining({ description: "Server is down", timeout: 0 })
  );
});

it("shows an edit at once, and what it was before", async () => {
  const answer = later();
  mocks.update.mockReturnValue(answer.promise);
  const { list, save } = await open();
  act(() => void save.update("ramen", input, {}));
  expect(list.current).toMatchObject({
    names: ["Sushi"],
    saving: true,
    moment: { kind: "edited", before: { description: "Ramen" } },
  });
  await act(async () => answer.reject(new Error("Server is down")));
  expect(list.current).toMatchObject({ names: ["Ramen"], saving: false });
});

it("takes a deleted expense out after its row is off the screen", async () => {
  mocks.remove.mockResolvedValue({});
  const { list, save } = await open();
  vi.useFakeTimers();
  mocks.list.mockResolvedValue([]);
  await act(() => save.remove(ramen as unknown as ExpenseTransaction));
  expect(list.current.names).toEqual(["Ramen"]);
  expect(mocks.invalidateBalances).toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(list.current.names).toEqual([]);
});

it("puts a deleted expense back when deleting fails", async () => {
  mocks.remove.mockRejectedValue(new Error("Server is down"));
  const { list, save } = await open();
  await act(() =>
    expect(save.remove(ramen as unknown as ExpenseTransaction)).rejects.toThrow(
      "Server is down"
    )
  );
  expect(list.current).toMatchObject({ names: ["Ramen"], saving: false });
  expect(list.current.moment).toBeUndefined();
});

it("closes the gap of a deleted row while the server is still busy", async () => {
  const answer = later();
  mocks.remove.mockReturnValue(answer.promise);
  const { list, save } = await open();
  vi.useFakeTimers();
  let removing: Promise<unknown> = Promise.resolve();
  act(() => {
    removing = save.remove(ramen as unknown as ExpenseTransaction);
  });
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(list.current.names).toEqual([]);
  await act(async () => {
    answer.reject(new Error("Server is down"));
    await expect(removing).rejects.toThrow("Server is down");
  });
  expect(list.current.names).toEqual(["Ramen"]);
});

it("keeps a row that is back before it was off the screen", async () => {
  mocks.remove.mockRejectedValue(new Error("Server is down"));
  const { list, save } = await open();
  vi.useFakeTimers();
  await act(() =>
    expect(
      save.remove(ramen as unknown as ExpenseTransaction)
    ).rejects.toThrow()
  );
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(list.current).toMatchObject({ names: ["Ramen"], saving: false });
});
