// apps/web/src/routes/_tma/chat.$chatId.spec.tsx
import { describe, it, expect, vi, beforeEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Route } from "./chat.$chatId";
import { useStartParams } from "@/hooks";
import { trpc } from "@/utils/trpc";

const mocks = vi.hoisted(() => ({
  groups: undefined as { groups: { chatId: number }[] } | undefined,
}));
const mockNavigate = vi.fn();
const mockSetItem = vi.fn();
const mockGetItem = vi.fn();

vi.mock("@tanstack/react-router", () => ({
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  createFileRoute: () => (config: any) => ({
    ...config,
    useParams: () => ({ chatId: "1234" }),
  }),
  useNavigate: () => mockNavigate,
}));

vi.mock("@/hooks", () => ({
  useStartParams: vi.fn(),
}));

vi.mock("@/utils/trpc", () => ({
  trpc: {
    chat: {
      getChat: {
        useQuery: vi.fn(() => ({ data: undefined, status: "pending" })),
      },
    },
  },
}));

vi.mock("@/components/features/Spaces/useMyGroups", () => ({
  useMyGroups: () => ({ data: mocks.groups }),
}));

vi.mock("@components/features", () => ({
  GroupPage: () => <div data-testid="group-page" />,
}));

vi.mock("@/components/features/Chat/InvalidChatScreen", () => ({
  default: () => <div data-testid="invalid-chat" />,
}));

vi.mock("@/components/features/Chat/NotInGroupScreen", () => ({
  default: ({ onRetry }: { onRetry: () => void }) => (
    <button data-testid="not-in-group" onClick={onRetry} />
  ),
}));

vi.mock("@/components/telegram/GroupLoadingScreen", () => ({
  default: () => <div data-testid="loading" />,
}));

vi.mock("@/components/telegram/LoadErrorScreen", () => ({
  default: () => <div data-testid="load-error" />,
}));

// Setup global mock for sessionStorage
global.sessionStorage = {
  setItem: mockSetItem,
  getItem: mockGetItem,
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(),
} as unknown as Storage;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const ChatIdRoute = (Route as any).component;

describe("chat.$chatId Deep Link Routing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should navigate to snapshots sub-route when deep link entity_type is 's' and flag is false", () => {
    mockGetItem.mockReturnValue(null); // Not consumed yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "s",
      entity_id: "uuid-1234",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).toHaveBeenCalledWith(
      "deep_link_consumed_uuid-1234",
      "true"
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/chat/$chatId/snapshots",
      params: { chatId: "1234" },
      search: { snapshotId: "uuid-1234" },
      replace: true,
    });
  });

  it("should not navigate if deep link is already consumed", () => {
    mockGetItem.mockReturnValue("true"); // Already consumed
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "s",
      entity_id: "uuid-1234",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("should navigate to chat main route with selectedExpense when deep link entity_type is 'e' and flag is false", () => {
    mockGetItem.mockReturnValue(null); // Not consumed yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "e",
      entity_id: "expense-uuid-5678",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).toHaveBeenCalledWith(
      "deep_link_consumed_expense-uuid-5678",
      "true"
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/chat/$chatId",
      params: { chatId: "1234" },
      search: {
        selectedTab: "transaction",
        selectedExpense: "expense-uuid-5678",
      },
      replace: true,
    });
  });

  it("should not navigate for entity_type 'e' when deep link is already consumed", () => {
    mockGetItem.mockReturnValue("true");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "e",
      entity_id: "expense-uuid-5678",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("should navigate to the schedule list with the modal pre-selected when deep link entity_type is 'rt' and flag is false", () => {
    mockGetItem.mockReturnValue(null); // Not consumed yet
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "rt",
      entity_id: "tmpl-uuid-1234",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).toHaveBeenCalledWith(
      "deep_link_consumed_tmpl-uuid-1234",
      "true"
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/chat/$chatId/recurring-expenses",
      params: { chatId: "1234" },
      search: { selectedTemplate: "tmpl-uuid-1234" },
      replace: true,
    });
  });

  it("should not navigate for entity_type 'rt' when deep link is already consumed", () => {
    mockGetItem.mockReturnValue("true");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "rt",
      entity_id: "tmpl-uuid-1234",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).not.toHaveBeenCalled();
    expect(mockNavigate).not.toHaveBeenCalled();
  });

  it("should navigate to the transaction tab with selectedSettlement when entity_type is 'st' and flag is false", () => {
    mockGetItem.mockReturnValue(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "st",
      entity_id: "settle-uuid-1",
    });

    render(<ChatIdRoute />);

    expect(mockSetItem).toHaveBeenCalledWith(
      "deep_link_consumed_settle-uuid-1",
      "true"
    );
    expect(mockNavigate).toHaveBeenCalledWith({
      to: "/chat/$chatId",
      params: { chatId: "1234" },
      search: {
        selectedTab: "transaction",
        selectedSettlement: "settle-uuid-1",
        relatedOnly: false,
      },
      replace: true,
    });
  });

  it("should not navigate for entity_type 'st' when already consumed", () => {
    mockGetItem.mockReturnValue("true");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: "1234",
      entity_type: "st",
      entity_id: "settle-uuid-1",
    });

    render(<ChatIdRoute />);

    expect(mockNavigate).not.toHaveBeenCalled();
  });
});

describe("chat.$chatId for another group than the app was opened from", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    cleanup();
    mocks.groups = undefined;
  });

  it("leaves the link for the group it is about", () => {
    mockGetItem.mockReturnValue(null);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({
      chat_id: 999,
      entity_type: "e",
      entity_id: "expense-uuid-5678",
    });
    render(<ChatIdRoute />);
    expect(mockNavigate).not.toHaveBeenCalled();
    expect(mockSetItem).not.toHaveBeenCalled();
  });

  it("shows the page at once for a group from your list", () => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue(null);
    render(<ChatIdRoute />);
    expect(screen.getByTestId("loading")).toBeDefined();
    cleanup();
    mocks.groups = { groups: [{ chatId: 1234 }] };
    render(<ChatIdRoute />);
    expect(screen.getByTestId("group-page")).toBeDefined();
    mocks.groups = undefined;
  });
});

describe("chat.$chatId when the group does not load", () => {
  const refetch = vi.fn();
  const showError = (code: string, data?: object) => {
    cleanup();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (useStartParams as any).mockReturnValue({ chat_id: "1234" });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (trpc.chat.getChat.useQuery as any).mockReturnValueOnce({
      data,
      status: "error",
      error: { data: { code } },
      isFetching: false,
      refetch,
    });
    render(<ChatIdRoute />);
  };

  it("tells a person who is not in the group, and lets them try again", () => {
    showError("FORBIDDEN");
    fireEvent.click(screen.getByTestId("not-in-group"));
    expect(refetch).toHaveBeenCalledOnce();
  });

  it("keeps the other two screens for their own errors", () => {
    showError("NOT_FOUND");
    expect(screen.getByTestId("invalid-chat")).toBeDefined();
    showError("SERVICE_UNAVAILABLE");
    expect(screen.getByTestId("load-error")).toBeDefined();
  });

  it("does not show a group from the last visit to somebody who left", () => {
    showError("FORBIDDEN", { title: "Trip" });
    expect(screen.getByTestId("not-in-group")).toBeDefined();
    expect(screen.queryByTestId("group-page")).toBeNull();
  });

  it("keeps showing the group when only the check fails", () => {
    showError("SERVICE_UNAVAILABLE", { title: "Trip" });
    expect(screen.getByTestId("group-page")).toBeDefined();
  });
});
