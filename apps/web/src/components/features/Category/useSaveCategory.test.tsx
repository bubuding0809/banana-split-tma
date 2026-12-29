import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trpcCache } from "@/test/trpcCache";
import { readFormDraft } from "@/utils/formDraft";
import {
  MIN_SAVING_MS,
  SAVED_MS,
  useIsSaving,
  useSaveState,
} from "../Saving/pendingChanges";
import { setPendingCategory, useCategories } from "./pendingCategories";
import { addCategoryDraftKey, useSaveCategory } from "./useSaveCategory";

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
const food = { id: "base:food", emoji: "🍜", title: "Food", kind: "base" };
const bali = { id: "chat:bali", emoji: "🏝️", title: "Bali", kind: "custom" };
const list = (hasCustomOrder = false) => ({
  hasCustomOrder,
  items: [food, bali].map((item, sortOrder) => ({
    ...item,
    sortOrder,
    hidden: false,
  })),
});
const never = () => new Promise(() => {});

const open = async (saved = list()) => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  trpcCache.client = client;
  trpcCache.calls["category.listByChat"] = async () => saved;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  const page = renderHook(
    () => ({
      names: useCategories(CHAT).data?.items.map((c) => c.title),
      others: useCategories(-2).data?.items.map((c) => c.title),
      saving: useIsSaving("chat:bali"),
      state: useSaveState("chat:bali"),
    }),
    { wrapper }
  ).result;
  await waitFor(() => expect(page.current.names).toEqual(["Food", "Bali"]));
  // On its own page, which goes away.
  const form = renderHook(() => useSaveCategory(CHAT), { wrapper });
  const save = form.result.current;
  form.unmount();
  return { page, save };
};
const gym = { emoji: "🏋️", title: "Gym" };

beforeEach(() => {
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.clearAllMocks();
  vi.useRealTimers();
  sessionStorage.clear();
  trpcCache.calls = {};
});

it("shows a new category at once, last, and keeps it when saved", async () => {
  let answer: (value: unknown) => void = () => {};
  const create = vi.fn(() => new Promise((resolve) => (answer = resolve)));
  trpcCache.calls["category.create"] = create;
  const { page, save } = await open();
  act(() => void save.create(gym, "gym"));
  expect(page.current.names).toEqual(["Food", "Bali", "Gym"]);
  expect(page.current.others).toEqual(["Food", "Bali"]);
  await waitFor(() =>
    expect(create).toHaveBeenCalledWith({ id: "gym", chatId: CHAT, ...gym })
  );
  trpcCache.calls["category.listByChat"] = never;
  await act(async () => answer({}));
  expect(page.current.names).toEqual(["Food", "Bali", "Gym"]);
  expect(mocks.show).not.toHaveBeenCalled();
});

it("puts a new category first when the chat has its own order", async () => {
  trpcCache.calls["category.create"] = never;
  const { page, save } = await open(list(true));
  act(() => void save.create(gym, "first"));
  expect(page.current.names).toEqual(["Gym", "Food", "Bali"]);
  // It never ends, and the next test starts without it.
  act(() => setPendingCategory("chat:first", undefined));
});

it("takes a new category back when saving fails, to try it again", async () => {
  trpcCache.calls["category.create"] = async () => {
    throw new Error("Server is down");
  };
  const { page, save } = await open();
  await act(() => save.create(gym, "gym2"));
  expect(page.current.names).toEqual(["Food", "Bali"]);
  expect(mocks.show).toHaveBeenCalledWith(
    expect.objectContaining({ description: "Server is down", timeout: 0 })
  );
  mocks.show.mock.calls[0]![0].action.onClick();
  expect(mocks.navigate).toHaveBeenCalledWith(
    expect.objectContaining({
      search: expect.objectContaining({ retry: "gym2" }),
    })
  );
  expect(readFormDraft(addCategoryDraftKey(CHAT, "gym2"))).toEqual(gym);
});

it("changes a category that was saved after all, when tried again", async () => {
  const create = vi.fn();
  const update = vi.fn(async () => ({}));
  trpcCache.calls["category.create"] = create;
  trpcCache.calls["category.update"] = update;
  const { page, save } = await open();
  trpcCache.calls["category.listByChat"] = never;
  await act(() => save.create(gym, "bali"));
  expect(create).not.toHaveBeenCalled();
  expect(update).toHaveBeenCalledWith({ chatCategoryId: "bali", ...gym });
  expect(page.current.names).toEqual(["Food", "Gym"]);
});

it("shows an edit at once, then that it is saved", async () => {
  trpcCache.calls["category.update"] = async () => ({});
  const { page, save } = await open();
  vi.useFakeTimers();
  let saving: Promise<void> | undefined;
  act(() => {
    saving = save.update("bali", { emoji: "🏝️", title: "Lombok" });
  });
  expect(page.current).toMatchObject({
    names: ["Food", "Lombok"],
    saving: true,
    state: "saving",
  });
  trpcCache.calls["category.listByChat"] = never;
  await act(() => saving!);
  expect(page.current).toMatchObject({ saving: false, state: "saving" });
  await act(() => vi.advanceTimersByTimeAsync(MIN_SAVING_MS));
  expect(page.current).toMatchObject({
    names: ["Food", "Lombok"],
    state: "saved",
  });
  await act(() => vi.advanceTimersByTimeAsync(SAVED_MS));
  expect(page.current.state).toBeUndefined();
});

it("only lets a deleted category go once the server says so", async () => {
  let answer: (value: unknown) => void = () => {};
  trpcCache.calls["category.delete"] = () =>
    new Promise((resolve) => (answer = resolve));
  const { page, save } = await open();
  await act(async () => void save.remove("bali", bali));
  expect(page.current).toMatchObject({
    names: ["Food", "Bali"],
    state: "saving",
  });
  trpcCache.calls["category.listByChat"] = never;
  await act(async () => answer({}));
  expect(page.current).toMatchObject({ names: ["Food"], state: undefined });
});

it("leaves a category in the list when deleting fails", async () => {
  trpcCache.calls["category.delete"] = async () => {
    throw new Error("Server is down");
  };
  const { page, save } = await open();
  await act(() => save.remove("bali", bali));
  expect(page.current).toMatchObject({
    names: ["Food", "Bali"],
    saving: false,
    state: undefined,
  });
  expect(mocks.show).toHaveBeenCalledOnce();
});
