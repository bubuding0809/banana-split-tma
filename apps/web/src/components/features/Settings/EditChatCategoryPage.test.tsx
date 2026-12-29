import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { saveFormDraft } from "@/utils/formDraft";
import { editCategoryDraftKey } from "../Category/useSaveCategory";
import EditChatCategoryPage from "./EditChatCategoryPage";

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  leave: vi.fn(),
  save: () => {},
  data: {
    items: [
      { id: "base:food", kind: "base", emoji: "🍜", title: "Food" },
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
  useNavigate: () => mocks.leave,
  useRouter: () => ({ history: { back: mocks.leave } }),
}));
vi.mock("emoji-picker-react", () => ({
  default: () => null,
  EmojiStyle: {},
  Theme: {},
}));
vi.mock("@/components/telegram/TelegramScreen", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/hooks/useBackButton", () => ({ useBackButton: vi.fn() }));
vi.mock("../Category/pendingCategories", () => ({
  useCategories: () => ({ data: mocks.data }),
}));
vi.mock("../Category/useSaveCategory", () => ({
  addCategoryDraftKey: () => "new",
  editCategoryDraftKey: (id: string) => id,
  useSaveCategory: () => ({ create: mocks.create, update: mocks.update }),
}));

const rename = (title: string) =>
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: title } });
const save = () => act(() => mocks.save());

describe("EditChatCategoryPage", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("keeps the saved emoji when nothing changed, and leaves at once", () => {
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    save();
    save();
    expect(mocks.update).toHaveBeenCalledOnce();
    expect(mocks.update).toHaveBeenCalledWith("bali", {
      emoji: "🏝️",
      title: "Bali Trip",
    });
    expect(mocks.leave).toHaveBeenCalledOnce();
  });

  it("suggests an emoji for a new name", () => {
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    rename("Pizza");
    save();
    expect(mocks.update).toHaveBeenCalledWith("bali", {
      emoji: "🍜",
      title: "Pizza",
    });
  });

  it("restores the emoji with the old name", () => {
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    rename("Pizza");
    rename("Bali Trip");
    save();
    expect(mocks.update).toHaveBeenCalledWith("bali", {
      emoji: "🏝️",
      title: "Bali Trip",
    });
  });

  it("says that a name is taken, and stays", () => {
    render(<EditChatCategoryPage chatId={1} />);
    rename(" food ");
    save();
    expect(
      screen.getByText("There is already a category called Food")
    ).toBeDefined();
    expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.leave).not.toHaveBeenCalled();
  });

  it("does not call a name taken by its own first try", () => {
    render(<EditChatCategoryPage chatId={1} retry="bali" />);
    rename("Bali Trip");
    expect(screen.queryByText(/There is already/)).toBeNull();
    save();
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ title: "Bali Trip" }),
      "bali"
    );
  });

  it("opens with what could not be saved", () => {
    saveFormDraft(editCategoryDraftKey("bali"), {
      emoji: "🦖",
      title: "Pizza",
    });
    render(<EditChatCategoryPage chatId={1} categoryId="bali" />);
    save();
    expect(mocks.update).toHaveBeenCalledWith("bali", {
      emoji: "🦖",
      title: "Pizza",
    });
  });
});
