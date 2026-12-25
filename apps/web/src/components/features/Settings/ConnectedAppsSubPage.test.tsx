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
import ConnectedAppsSubPage from "./ConnectedAppsSubPage";

const show = vi.hoisted(() => vi.fn());
const openLink = vi.hoisted(() => vi.fn());

vi.mock("@/utils/trpc", async () => await import("@/test/trpcMock"));
vi.mock("@telegram-apps/sdk-react", () => ({
  hapticFeedback: { notificationOccurred: vi.fn(), impactOccurred: vi.fn() },
  openLink,
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show, dismiss: vi.fn() }),
}));
vi.mock("@/components/telegram/ConfirmDialog", () => ({
  default: (props: { open: boolean; action: string; onConfirm: () => void }) =>
    props.open && <button onClick={props.onConfirm}>{props.action}</button>,
}));
vi.mock("@/components/telegram/TelegramScreen", () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/components/telegram/TelegramDrawer", () => ({
  default: (props: { open: boolean; children: ReactNode }) =>
    props.open && props.children,
}));
vi.mock("@repo/ui/components/drawer", () => ({
  DrawerBody: ({ children }: { children: ReactNode }) => children,
  DrawerFooter: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("@/hooks/useBackButton", () => ({ useBackButton: vi.fn() }));

const APP = {
  id: "a1",
  name: "Claude",
  createdAt: new Date(),
  lastUsedAt: new Date(),
};

beforeEach(() => {
  openLink.mockClear();
  trpcMock.reset();
  show.mockClear();
});
afterEach(cleanup);

const onGuideOpenChange = vi.fn();

const showApps = (
  apps: object[],
  connectUrl: string | null = null,
  guideOpen = false
) => {
  trpcMock.queries["connectedApp.list"] = { apps, connectUrl };
  render(
    <ConnectedAppsSubPage
      chatId={42}
      guideOpen={guideOpen}
      onGuideOpenChange={onGuideOpenChange}
    />
  );
};

it("disconnects an app after asking", async () => {
  const disconnect = trpcMock.onMutation("connectedApp.disconnect");
  showApps([APP]);
  fireEvent.click(screen.getByText("Claude"));
  expect(disconnect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText("Disconnect"));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({ title: "Claude disconnected" })
  );
  expect(disconnect).toHaveBeenCalledWith({ id: "a1" });
  expect(trpcMock.invalidated).toContain("connectedApp.list");
});

it("says so when disconnecting fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  trpcMock.mutations["connectedApp.disconnect"] = () => {
    throw new Error("offline");
  };
  showApps([APP]);
  fireEvent.click(screen.getByText("Claude"));
  fireEvent.click(screen.getByText("Disconnect"));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({
      title: "Couldn't disconnect it. Please try again.",
    })
  );
});

it("offers the Claude guide only when connecting is possible", () => {
  showApps([], null, true);
  expect(screen.getByText("No apps connected")).toBeTruthy();
  expect(screen.queryByText("Connect Claude")).toBeNull();
  expect(screen.queryByText("Copy link")).toBeNull();
  cleanup();
  showApps([], "https://banana.test/mcp");
  fireEvent.click(screen.getByText("Connect Claude"));
  expect(onGuideOpenChange).toHaveBeenCalledWith(true);
});

it("copies the link from the guide", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps([], "https://banana.test/mcp", true);
  fireEvent.click(screen.getByText("Copy link"));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({ title: "Link copied", timeout: 3000 })
  );
  expect(writeText).toHaveBeenCalledWith("https://banana.test/mcp");
  expect(openLink).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it.each([
  ["once the link is copied", true],
  ["even if copying fails", false],
])("opens Claude %s", async (_, copies) => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  let finish = () => {};
  const writeText = vi.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        finish = copies ? resolve : () => reject(new Error("blocked"));
      })
  );
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps([], "https://banana.test/mcp", true);
  fireEvent.click(screen.getByRole("button", { name: "Add to Claude" }));
  expect(writeText).toHaveBeenCalledWith("https://banana.test/mcp");
  expect(openLink).not.toHaveBeenCalled();
  finish();
  await waitFor(() =>
    expect(openLink).toHaveBeenCalledWith(
      "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Banana%20Splitz&connectorUrl=https%3A%2F%2Fbanana.test%2Fmcp"
    )
  );
  vi.unstubAllGlobals();
});
