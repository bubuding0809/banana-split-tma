import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import EditChatCategoryPage from "./EditChatCategoryPage";

const mocks = vi.hoisted(() => ({
  update: vi.fn(),
  save: () => {},
  data: {
    items: [
      { id: "chat:bali", kind: "custom", emoji: "🏝️", title: "Bali Trip" },
    ],
  },
}));

vi.mock("@telegram-apps/sdk-react", () => {
  const button = () => ({
    mount: vi.fn(),
    setParams: vi.fn(),
    onClick: vi.fn(() => () => {}),
  });
  return {
    hapticFeedback: { notificationOccurred: vi.fn(), impactOccurred: vi.fn() },
    mainButton: {
      ...button(),
      onClick: (handler: () => void) => {
        mocks.save = handler;
        return () => {};
      },
    },
    secondaryButton: button(),
    themeParams: {},
    useSignal: () => undefined,
  };
});
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ history: { back: vi.fn() } }),
}));
vi.mock("emoji-picker-react", () => ({
  default: () => null,
  EmojiStyle: {},
  Theme: {},
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show: vi.fn(), dismiss: vi.fn() }),
}));
vi.mock("@/components/telegram/TelegramScreen", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/hooks/useBackButton", () => ({ useBackButton: vi.fn() }));
vi.mock("@/utils/trpc", () => {
  const mutation = { useMutation: () => ({ mutate: vi.fn() }) };
  return {
    trpc: {
      useUtils: () => ({}),
      category: {
        listByChat: { useQuery: () => ({ data: mocks.data }) },
        create: mutation,
        delete: mutation,
        update: { useMutation: () => ({ mutate: mocks.update }) },
      },
    },
  };
});

const rename = (title: string) =>
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: title } });
const saved = () => {
  mocks.save();
  return mocks.update.mock.lastCall?.[0];
};

describe("EditChatCategoryPage", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("keeps the saved emoji when nothing changed", () => {
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    expect(saved()).toMatchObject({ emoji: "🏝️", title: "Bali Trip" });
  });

  it("suggests an emoji for a new name, and restores it with the old name", () => {
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    rename("Pizza");
    expect(saved()).toMatchObject({ emoji: "🍜", title: "Pizza" });
    rename("Bali Trip");
    expect(saved()).toMatchObject({ emoji: "🏝️", title: "Bali Trip" });
  });
});
