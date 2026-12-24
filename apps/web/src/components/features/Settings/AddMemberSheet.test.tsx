import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import AddMemberSheet from "./AddMemberSheet";

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  add: vi.fn(),
  show: vi.fn(),
  refresh: vi.fn(),
  openLink: vi.fn(),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({ chat: { invalidate: mocks.refresh } }),
    chat: {
      listAddableMembers: { useQuery: mocks.list },
      addTelegramMembers: {
        useMutation: () => ({ isPending: false, mutateAsync: mocks.add }),
      },
    },
  },
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: {
    impactOccurred: vi.fn(),
    notificationOccurred: vi.fn(),
    selectionChanged: vi.fn(),
  },
  openTelegramLink: mocks.openLink,
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("@/components/ui/MemberAvatar", () => ({ default: () => null }));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: ReactNode }) => children,
  DrawerFooter: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

const people = [
  { id: "2", firstName: "Alex", lastName: "Carter", username: "alex" },
  { id: "3", firstName: "Sam", lastName: null, username: null },
];
const onOpenChange = vi.fn();
const onLaunchBot = vi.fn();
const open = () =>
  render(
    <AddMemberSheet
      chatId={-1}
      open
      onOpenChange={onOpenChange}
      onLaunchBot={onLaunchBot}
    />
  );
const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name });
const tick = (name: RegExp) =>
  fireEvent.click(
    screen.getByRole("checkbox", { name }).closest("label") as HTMLElement
  );

beforeEach(() => {
  vi.clearAllMocks();
  mocks.list.mockReturnValue({ data: people, isError: false });
  mocks.add.mockResolvedValue({ added: 1 });
});
afterEach(cleanup);

it("adds only the people who are ticked", async () => {
  open();
  expect(button("Add").disabled).toBe(true);
  tick(/Sam/);
  fireEvent.click(button("Add 1 person"));
  await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  expect(mocks.add).toHaveBeenCalledWith({ chatId: -1, userIds: [3] });
  expect(mocks.show).toHaveBeenCalledWith({ title: "Added 1 person" });
  expect(mocks.refresh).toHaveBeenCalled();
});

it("stays open with the same people ticked when adding fails", async () => {
  mocks.add.mockRejectedValueOnce(new Error("down"));
  open();
  tick(/Alex/);
  tick(/Sam/);
  fireEvent.click(button("Add 2 people"));
  await waitFor(() =>
    expect(mocks.show).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Couldn't add them" })
    )
  );
  expect(onOpenChange).not.toHaveBeenCalled();
  expect(button("Add 2 people")).toBeTruthy();
});

it("says so when everybody is here, and still offers contacts", () => {
  mocks.list.mockReturnValue({ data: [], isError: false });
  open();
  expect(screen.getByText(/Everyone's here already/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Add" })).toBeNull();
  fireEvent.click(button(/from your contacts/));
  fireEvent.click(button(/Let's go/));
  expect(mocks.openLink).toHaveBeenCalledWith(
    expect.stringContaining("?start=ADD_MEMBER-1")
  );
  expect(onLaunchBot).toHaveBeenCalled();
});

it("offers contacts while Telegram is still answering", () => {
  mocks.list.mockReturnValue({ data: undefined, isError: false });
  open();
  expect(screen.getByText(/Asking Telegram/)).toBeTruthy();
  expect(button(/from your contacts/)).toBeTruthy();
});

it("goes to the contacts way when Telegram has no list", () => {
  mocks.list.mockReturnValue({ data: undefined, isError: true });
  open();
  expect(button(/Let's go/)).toBeTruthy();
});
