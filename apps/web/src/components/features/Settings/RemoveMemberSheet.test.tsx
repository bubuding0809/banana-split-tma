import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RemoveMemberSheet from "./RemoveMemberSheet";

const mocks = vi.hoisted(() => ({
  balance: vi.fn(),
  removal: { isPending: false, mutate: vi.fn() },
  drawer: { close: () => {} },
  fail: () => {},
  show: vi.fn(),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    useUtils: () => ({}),
    chat: {
      getMemberBalanceSummary: { useQuery: mocks.balance },
      removeMember: {
        useMutation: (options: { onError: () => void }) => {
          mocks.fail = options.onError;
          return mocks.removal;
        },
      },
    },
  },
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { impactOccurred: vi.fn(), notificationOccurred: vi.fn() },
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: mocks.show }),
}));
vi.mock("@/components/ui/MemberAvatar", () => ({ default: () => null }));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: ReactNode }) => children,
  DrawerFooter: ({ children }: { children: ReactNode }) => children,
}));
// Keeps its content when closed, like the real one while it slides down.
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: (props: {
    title: ReactNode;
    children: ReactNode;
    onOpenChange: (open: boolean) => void;
  }) => {
    mocks.drawer.close = () => props.onOpenChange(false);
    return (
      <>
        <h2>{props.title}</h2>
        {props.children}
      </>
    );
  },
}));

const sam = { id: "2", firstName: "Sam", lastName: null, username: null };
const onOpenChange = vi.fn();
const sheet = (member: typeof sam | null, isYou: boolean) => (
  <RemoveMemberSheet
    chatId={-1}
    member={member}
    isYou={isYou}
    onOpenChange={onOpenChange}
    onRemoved={vi.fn()}
  />
);

describe("RemoveMemberSheet", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.removal.isPending = false;
    mocks.balance.mockReturnValue({ data: { balances: [] } });
  });
  afterEach(cleanup);

  it("keeps the same person and wording while it closes", () => {
    const { rerender } = render(sheet(sam, true));
    rerender(sheet(null, false));
    expect(screen.getByRole("heading").textContent).toBe("Remove Sam?");
    expect(screen.getByRole("button", { name: "Leave group" })).toBeTruthy();
    expect(mocks.balance).toHaveBeenLastCalledWith(
      { chatId: -1, userId: 2 },
      expect.objectContaining({ enabled: false })
    );
  });

  it("does not close while the removal is running", () => {
    const { rerender } = render(sheet(sam, false));
    mocks.removal.isPending = true;
    rerender(sheet(sam, false));
    mocks.drawer.close();
    expect(onOpenChange).not.toHaveBeenCalled();

    mocks.removal.isPending = false;
    rerender(sheet(sam, false));
    mocks.drawer.close();
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("says a removal failed, unless the drawer shows why", async () => {
    const refetch = vi.fn().mockResolvedValue({ data: { balances: [] } });
    mocks.balance.mockReturnValue({ data: { balances: [] }, refetch });
    render(sheet(sam, false));
    mocks.fail();
    await waitFor(() =>
      expect(mocks.show).toHaveBeenCalledWith({
        title: "Couldn't remove them",
        description: "Please try again.",
      })
    );

    mocks.show.mockClear();
    refetch.mockResolvedValue({
      data: { balances: [{ currency: "SGD", amount: 5 }] },
    });
    await mocks.fail();
    expect(mocks.show).not.toHaveBeenCalled();
  });
});
