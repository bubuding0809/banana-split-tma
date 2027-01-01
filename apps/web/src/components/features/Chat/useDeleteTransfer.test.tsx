import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { trpcCache } from "@/test/trpcCache";
import { setRowMoment, TOSS_MS } from "../Moments/rowMoment";
import { useSaveState } from "../Saving/pendingChanges";
import { type Transfer, useChatTransfers } from "./pendingTransfers";
import { useDeleteTransfer } from "./useDeleteTransfer";

vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@/utils/trpc", () => import("@/test/trpcCache"));

const transfer = { id: "t", amount: 20 } as unknown as Transfer;

const open = async (answer: () => Promise<unknown>) => {
  const client = new QueryClient();
  trpcCache.client = client;
  trpcCache.calls["debtTransfer.getAllByChat"] = async () => [transfer];
  trpcCache.calls["debtTransfer.deleteTransfer"] = answer;
  client.setQueryData(["chat.getDebtorsMultiCurrency"], []);
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const { result } = renderHook(
    () => ({
      count: useChatTransfers(-1).transfers?.length,
      state: useSaveState("t"),
      remove: useDeleteTransfer(-1),
    }),
    { wrapper }
  );
  await waitFor(() => expect(result.current.count).toBe(1));
  const balancesAreOld = () =>
    client.getQueryState(["chat.getDebtorsMultiCurrency"])?.isInvalidated;
  return { result, balancesAreOld };
};

afterEach(() => {
  vi.useRealTimers();
  setRowMoment(undefined);
});

it("keeps the transfer and the balances until the server has deleted it", async () => {
  let answer: (value?: unknown) => void = () => {};
  const { result, balancesAreOld } = await open(
    () => new Promise((resolve) => (answer = resolve))
  );
  vi.useFakeTimers();
  act(() => void result.current.remove(transfer));
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(result.current).toMatchObject({ count: 1, state: "saving" });
  expect(balancesAreOld()).toBe(false);

  trpcCache.calls["debtTransfer.getAllByChat"] = async () => [];
  await act(async () => answer());
  expect(balancesAreOld()).toBe(true);
  await act(() => vi.advanceTimersByTimeAsync(TOSS_MS));
  expect(result.current).toMatchObject({ count: 0, state: undefined });
});

it("leaves it in the list when deleting fails", async () => {
  const { result } = await open(async () => {
    throw new Error("Server is down");
  });
  await act(() =>
    expect(result.current.remove(transfer)).rejects.toThrow("Server is down")
  );
  expect(result.current).toMatchObject({ count: 1, state: undefined });
});
