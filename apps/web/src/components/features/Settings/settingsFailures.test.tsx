import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { trpcMock } from "@/test/trpcMock";
import DeveloperSubPage from "./DeveloperSubPage";
import EditReminderScheduleModal from "./EditReminderScheduleModal";
import OrganizeCategoriesPage from "./OrganizeCategoriesPage";

const show = vi.hoisted(() => vi.fn());

vi.mock("@/utils/trpc", async () => await import("@/test/trpcMock"));
vi.mock("@telegram-apps/sdk-react", () => {
  const button = () => ({
    mount: vi.fn(),
    setParams: Object.assign(vi.fn(), { ifAvailable: vi.fn() }),
    onClick: Object.assign(
      vi.fn(() => () => {}),
      { ifAvailable: vi.fn() }
    ),
    isVisible: () => false,
  });
  return {
    hapticFeedback: { notificationOccurred: vi.fn(), impactOccurred: vi.fn() },
    initData: {},
    mainButton: button(),
    secondaryButton: button(),
    themeParams: {},
    useSignal: () => undefined,
  };
});
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => vi.fn(),
  useRouter: () => ({ history: { back: vi.fn() } }),
}));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show, dismiss: vi.fn() }),
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: ReactNode }) => children,
  DrawerFooter: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramScreen", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/useBackButton", () => ({ useBackButton: vi.fn() }));
vi.mock("@/hooks/useBottomButton", () => ({ useBottomButton: vi.fn() }));
vi.mock("./TokenNameSheet", () => ({
  default: (props: { mode: string; onSubmit: (name: string) => void }) =>
    props.mode === "create" && (
      <button onClick={() => props.onSubmit("Laptop")}>Create</button>
    ),
}));

beforeEach(() => {
  trpcMock.reset();
  show.mockClear();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("keeps an edited reminder when the page behind it renders again", () => {
  const modal = () => (
    <EditReminderScheduleModal
      open
      onOpenChange={vi.fn()}
      chatId={1}
      initialValues={{
        timezone: "Asia/Singapore",
        dayOfWeek: "sunday",
        time: "9pm",
      }}
    />
  );
  const { rerender } = render(modal());
  const time = screen.getByLabelText<HTMLInputElement>("Time");
  expect(time.value).toBe("21:00");
  fireEvent.change(time, { target: { value: "08:00" } });
  rerender(modal());
  expect(time.value).toBe("08:00");
});

it.each([
  ["Token copied", () => Promise.resolve()],
  ["Couldn't copy it. Please try again.", () => Promise.reject(new Error())],
])("says '%s' only when that is what happened", async (title, writeText) => {
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  trpcMock.onMutation("apiKey.generateToken", { rawKey: "test-key" });
  render(<DeveloperSubPage chatId={1} />);
  fireEvent.click(screen.getByText("Create"));
  fireEvent.click(await screen.findByText("Copy token"));
  await waitFor(() => expect(show).toHaveBeenCalled());
  expect(show).toHaveBeenCalledTimes(1);
  expect(show.mock.lastCall?.[0]).toMatchObject({ title });
});

it("lets the eye button handle Enter instead of starting a drag", () => {
  trpcMock.queries["category.listByChat"] = {
    items: [
      { id: "base:food", kind: "base", emoji: "🍜", title: "Food" },
      { id: "base:home", kind: "base", emoji: "🏠", title: "Home" },
    ],
  };
  render(<OrganizeCategoriesPage chatId={1} />);
  const eye = screen.getAllByRole("button", { name: "Hide category" })[0]!;
  // A drag would cancel the key press, and with it the click.
  expect(fireEvent.keyDown(eye, { key: "Enter", code: "Enter" })).toBe(true);
});
