import { act, renderHook } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { useSaveChat } from "./useSaveSettings";

const show = vi.hoisted(() => vi.fn());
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
          invalidate: vi.fn(),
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
    onMutate: (input: object) => { undo: () => void };
    onError: (error: null, input: null, context: { undo: () => void }) => void;
  };

beforeEach(() => {
  show.mockClear();
  cache.chat = { id: 7, notifyOnExpense: true, notifyOnTransfer: true };
});

it("shows a change right away, and takes back only that one if it fails", () => {
  const { onMutate, onError } = save();
  const first = onMutate({ chatId: 1, notifyOnExpense: false });
  expect(cache.chat).toEqual({
    id: 7,
    notifyOnExpense: false,
    notifyOnTransfer: true,
  });

  onMutate({ chatId: 1, notifyOnTransfer: false });
  act(() => onError(null, null, first));
  expect(cache.chat).toEqual({
    id: 7,
    notifyOnExpense: true,
    notifyOnTransfer: false,
  });
  expect(show).toHaveBeenCalledWith({
    title: "Couldn't save the change. Please try again.",
  });
});
