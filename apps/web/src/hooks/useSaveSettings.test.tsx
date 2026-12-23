import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useSaveChat } from "./useSaveSettings";

const show = vi.hoisted(() => vi.fn());
const invalidate = vi.hoisted(() => vi.fn());
const cache = vi.hoisted(() => ({ chat: {} as Record<string, unknown> }));

vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { notificationOccurred: { ifAvailable: vi.fn() } },
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show }),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({
      chat: {
        getChat: {
          setData: (_: unknown, update: (prev: unknown) => never) => {
            cache.chat = update(cache.chat);
          },
          cancel: vi.fn(),
          invalidate,
        },
      },
      user: {},
    }),
    chat: { updateChat: { useMutation: (options: unknown) => options } },
  },
}));

// The mock hands back the options, to run each part by hand.
const save = () =>
  renderHook(() => useSaveChat(1)).result.current as unknown as {
    onMutate: (input: object) => Promise<{ undo: () => void }>;
    onError: (error: null, input: null, context: { undo: () => void }) => void;
  };

beforeEach(() => {
  show.mockClear();
  cache.chat = { id: 7, notifyOnExpense: true, notifyOnTransfer: true };
});

it("shows a change right away, and takes back only that one if it fails", async () => {
  const { onMutate, onError } = save();
  const first = await onMutate({ chatId: 1, notifyOnExpense: false });
  expect(cache.chat).toEqual({
    id: 7,
    notifyOnExpense: false,
    notifyOnTransfer: true,
  });

  await onMutate({ chatId: 1, notifyOnTransfer: false });
  act(() => onError(null, null, first));
  expect(cache.chat).toEqual({
    id: 7,
    notifyOnExpense: true,
    notifyOnTransfer: false,
  });
  expect(show).toHaveBeenCalledWith({
    title: "Couldn't save the change. Please try again.",
  });
  // Then asks the server, in case the same field was changed twice.
  expect(invalidate).toHaveBeenCalledWith({ chatId: 1 });
});
