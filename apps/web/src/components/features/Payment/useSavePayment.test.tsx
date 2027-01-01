import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import { TRPCClientError } from "@trpc/client";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trpcCache } from "@/test/trpcCache";
import { readFormDraft } from "@/utils/formDraft";
import { setRowMoment, TOSS_MS, useRowMoment } from "../Moments/rowMoment";
import {
  MIN_SAVING_MS,
  useIsSaving,
  useSaveState,
} from "../Saving/pendingChanges";
import { SAVE_TIMEOUT_MS } from "../Saving/saveInTime";
import { type Payment, useChatPayments } from "./pendingPayments";
import { paymentDraftKey, useSavePayment } from "./useSavePayment";

const mocks = vi.hoisted(() => ({
  show: vi.fn(),
  navigate: vi.fn(),
  invalidateBalances: vi.fn(),
}));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcCache"));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => mocks.navigate,
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("../Chat/TransactionDetailsParts", () => ({
  useInvalidateChatBalances: () => mocks.invalidateBalances,
}));

const CHAT = -1;
const ID = "first-try";
const input = {
  chatId: CHAT,
  senderId: 1,
  receiverId: 2,
  amount: 30,
  currency: "SGD",
  description: "Tickets",
  date: new Date(2026, 11, 5),
};
const lunch: Payment = {
  ...input,
  id: "lunch",
  description: "Lunch",
  createdAt: new Date(2026, 11, 1),
  updatedAt: new Date(2026, 11, 1),
};

const later = () => {
  let resolve: (value?: unknown) => void = () => {};
  let reject: (error: Error) => void = () => {};
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

const open = async (id: string) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  trpcCache.client = client;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const list = renderHook(
    () => ({
      notes: useChatPayments(CHAT).payments?.map((p) => p.description),
      others: useChatPayments(-2).payments?.map((p) => p.description),
      saving: useIsSaving(id),
      state: useSaveState(id),
      moment: useRowMoment(),
    }),
    { wrapper }
  ).result;
  await waitFor(() => expect(list.current.notes).toEqual(["Lunch"]));
  // On its own page, which goes away.
  const form = renderHook(() => useSavePayment(CHAT), { wrapper });
  const save = form.result.current;
  form.unmount();
  return { list, save, client };
};
const answerWith = (path: string, answer: () => Promise<unknown>) => {
  const call = vi.fn<(sent?: unknown) => Promise<unknown>>(answer);
  trpcCache.calls[`settlement.${path}`] = call;
  return call;
};
const answerList = (rows: Payment[]) =>
  answerWith("getAllSettlementsByChat", async () => rows);

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  answerList([lunch]);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
  setRowMoment(undefined);
});

it("shows a payment at once, and the balances only when it is saved", async () => {
  const answer = later();
  const create = answerWith("createSettlement", () => answer.promise);
  const { list, save, client } = await open(ID);
  act(() => void save.create(input, {}, ID));
  expect(list.current).toMatchObject({
    notes: ["Tickets", "Lunch"],
    others: ["Lunch"],
    state: "saving",
    moment: { id: ID, kind: "new" },
  });
  expect(mocks.invalidateBalances).not.toHaveBeenCalled();

  // A refresh from before the save does not take it away.
  await act(() => client.refetchQueries());
  expect(create).toHaveBeenCalledWith({ ...input, id: ID });
  expect(list.current.notes).toEqual(["Tickets", "Lunch"]);

  answerWith("getAllSettlementsByChat", () => later().promise);
  vi.useFakeTimers();
  await act(async () => answer.resolve());
  expect(list.current.notes).toEqual(["Tickets", "Lunch"]);
  expect(mocks.invalidateBalances).toHaveBeenCalledOnce();
  await act(() => vi.advanceTimersByTimeAsync(MIN_SAVING_MS));
  expect(list.current.state).toBe("saved");
});

it("takes a payment back when saving fails, and opens the form again", async () => {
  answerWith("createSettlement", async () => {
    throw new Error("Server is down");
  });
  const { list, save } = await open(ID);
  await act(() => save.create(input, { amount: "30" }, ID));
  expect(list.current).toMatchObject({ notes: ["Lunch"], state: undefined });
  expect(list.current.moment).toBeUndefined();
  expect(readFormDraft(paymentDraftKey(CHAT, ID))).toEqual({ amount: "30" });
  const { action, description } = mocks.show.mock.calls[0]![0];
  expect(description).toBe("Server is down");
  action.onClick();
  expect(mocks.navigate.mock.calls[0]![0].search.retry).toBe(ID);
});

it("does not wait for an answer that does not come", async () => {
  answerWith("createSettlement", () => later().promise);
  const { list, save } = await open(ID);
  vi.useFakeTimers();
  act(() => void save.create(input, {}, ID));
  await act(() => vi.advanceTimersByTimeAsync(SAVE_TIMEOUT_MS));
  expect(list.current.notes).toEqual(["Lunch"]);
  expect(mocks.show.mock.calls[0]![0].description).toMatch(/No connection/);
  // It may have been saved after all.
  expect(mocks.invalidateBalances).toHaveBeenCalled();
});

it("says so when the first try was saved after all", async () => {
  answerWith("createSettlement", async () => {
    throw TRPCClientError.from({
      error: { message: "Taken", code: -32009, data: { code: "CONFLICT" } },
    });
  });
  const { save } = await open(ID);
  await act(() => save.create(input, {}, ID));
  expect(mocks.show).toHaveBeenCalledOnce();
  expect(mocks.show.mock.calls[0]![0].title).toMatch(/already saved/);
  expect(mocks.invalidateBalances).toHaveBeenCalled();
});

it("only lets a deleted payment go once the server says so", async () => {
  const answer = later();
  answerWith("deleteSettlement", () => answer.promise);
  const { list, save } = await open("lunch");
  vi.useFakeTimers();
  act(() => void save.remove(lunch));
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(list.current).toMatchObject({
    notes: ["Lunch"],
    saving: true,
    state: "saving",
  });
  expect(mocks.invalidateBalances).not.toHaveBeenCalled();

  answerList([]);
  await act(async () => answer.resolve());
  expect(list.current.moment?.kind).toBe("deleted");
  expect(mocks.invalidateBalances).toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(list.current).toMatchObject({ notes: [], state: undefined });
});

it("leaves a payment in the list when deleting fails", async () => {
  answerWith("deleteSettlement", async () => {
    throw new Error("Server is down");
  });
  const { list, save } = await open("lunch");
  await act(() => expect(save.remove(lunch)).rejects.toThrow("Server is down"));
  expect(list.current).toMatchObject({
    notes: ["Lunch"],
    saving: false,
    state: undefined,
  });
});
