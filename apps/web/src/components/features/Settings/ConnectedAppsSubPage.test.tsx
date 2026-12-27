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
  useLaunchParams: () => ({ platform: "ios" }),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => vi.fn() }));
vi.mock("@repo/ui/components/snackbar", () => ({
  useSnackbar: () => ({ show, dismiss: vi.fn() }),
}));
vi.mock("@/components/telegram/ConfirmDialog", () => ({
  default: (props: { open: boolean; onConfirm: () => void }) =>
    props.open && <button onClick={props.onConfirm}>Confirm</button>,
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
vi.mock("./SittingBanana", () => ({ default: () => null }));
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
  fireEvent.click(screen.getByRole("button", { name: /^Claude/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Disconnect Claude/ }));
  expect(disconnect).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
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
  fireEvent.click(screen.getByRole("button", { name: /^Claude/ }));
  fireEvent.click(screen.getByRole("button", { name: /^Disconnect Claude/ }));
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({
      title: "Couldn't disconnect it. Please try again.",
    })
  );
});

it("offers the Claude guide only when connecting is possible", () => {
  showApps([], null, true);
  expect(screen.getByText("No apps connected")).toBeTruthy();
  expect(screen.queryByRole("button")).toBeNull();
  cleanup();
  showApps([], "https://banana.test/mcp");
  fireEvent.click(screen.getByRole("button", { name: "Connect Claude" }));
  expect(onGuideOpenChange).toHaveBeenCalledWith(true);
});

it("copies the link from the guide", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps([], "https://banana.test/mcp", true);
  fireEvent.click(screen.getByText("Copy link instead"));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({
      title: "Link copied",
      description: "In Claude, add it as a custom connector.",
    })
  );
  expect(writeText).toHaveBeenCalledWith("https://banana.test/mcp");
  expect(openLink).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("does not offer Claude again once it is connected", () => {
  showApps([APP], "https://banana.test/mcp");
  expect(screen.queryByRole("button", { name: "Connect Claude" })).toBeNull();
});

it("opens our page in Claude's directory", () => {
  showApps([], "https://banana-split-tma-lambda.vercel.app/mcp", true);
  fireEvent.click(screen.getByRole("button", { name: "Add to Claude" }));
  expect(openLink).toHaveBeenCalledWith(
    "https://claude.ai/directory/banana-splitz"
  );
});

// The directory only has the live one, so a test bot must not send people there.
it("fills in the link for a server that is not in the directory", () => {
  showApps([], "https://banana.test/mcp", true);
  fireEvent.click(screen.getByRole("button", { name: "Add to Claude" }));
  expect(openLink).toHaveBeenCalledWith(
    "https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=Banana%20Splitz&connectorUrl=https%3A%2F%2Fbanana.test%2Fmcp"
  );
});

it("notices when Claude has connected", () => {
  const URL = "https://banana.test/mcp";
  const page = () => (
    <ConnectedAppsSubPage
      chatId={42}
      guideOpen
      onGuideOpenChange={onGuideOpenChange}
    />
  );
  onGuideOpenChange.mockClear();
  trpcMock.queries["connectedApp.list"] = { apps: [], connectUrl: URL };
  const { rerender } = render(page());
  fireEvent.click(screen.getByRole("button", { name: "Add to Claude" }));
  expect(screen.getByText(/Waiting for Claude/)).toBeTruthy();
  trpcMock.queries["connectedApp.list"] = { apps: [APP], connectUrl: URL };
  rerender(page());
  expect(show).toHaveBeenCalledWith({ title: "Claude is connected" });
  expect(onGuideOpenChange).toHaveBeenCalledWith(false);
});

it("sends people back to Claude after the Telegram login", () => {
  onGuideOpenChange.mockClear();
  trpcMock.queries["connectedApp.list"] = {
    apps: [],
    connectUrl: "https://banana.test/mcp",
    finishing: true,
  };
  render(
    <ConnectedAppsSubPage
      chatId={42}
      guideOpen
      onGuideOpenChange={onGuideOpenChange}
    />
  );
  expect(onGuideOpenChange).toHaveBeenCalledWith(true);
  expect(screen.getByText(/Go back to Claude to finish/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Back to Claude" }));
  expect(openLink).toHaveBeenCalledWith(
    "https://claude.ai/settings/connectors"
  );
});

it("shows where another app is, and copies the link for more", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps(
    [APP, { ...APP, id: "a2", name: "Helper (helper.test)" }],
    "https://banana.test/mcp"
  );
  expect(screen.getByText("Helper")).toBeTruthy();
  expect(screen.getByText("Connected · helper.test")).toBeTruthy();
  expect(screen.queryByText("Disconnect")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Copy link" }));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({
      title: "Link copied",
      description: "Add it as a custom connector in your AI app.",
    })
  );
  expect(writeText).toHaveBeenCalledWith("https://banana.test/mcp");
  vi.unstubAllGlobals();
});

it.each([
  ["ChatGPT", "link", "https://chatgpt.com/plugins?no_universal_links=1"],
  ["Muse", "message", "https://muse.ai/chat"],
  ["Grok", "link", "https://grok.com/connectors"],
])("copies what %s needs, then opens it", async (name, copies, url) => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps([], "https://banana.test/mcp");
  fireEvent.click(screen.getByRole("button", { name: `Connect ${name}` }));
  fireEvent.click(screen.getByText(`Copy ${copies} and open ${name}`));
  await waitFor(() => expect(openLink).toHaveBeenCalledWith(url));
  expect(writeText.mock.calls[0]?.[0]).toContain("https://banana.test/mcp");
  vi.unstubAllGlobals();
});

it("does not open the app when copying failed", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const writeText = vi.fn().mockRejectedValue(new Error("not allowed"));
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps([], "https://banana.test/mcp");
  fireEvent.click(screen.getByRole("button", { name: "Connect Grok" }));
  fireEvent.click(screen.getByText("Copy link and open Grok"));
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({
      title: "Couldn't copy it. Please try again.",
    })
  );
  expect(openLink).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
});

it("stops offering an app only when the real one is connected", () => {
  showApps(
    [
      { ...APP, id: "a2", name: "Grok (grok.com)" },
      { ...APP, id: "a3", name: "ChatGPT (chatgpt.com.evil.test)" },
    ],
    "https://banana.test/mcp"
  );
  expect(screen.queryByRole("button", { name: "Connect Grok" })).toBeNull();
  expect(screen.getByRole("button", { name: "Connect ChatGPT" })).toBeTruthy();
});

it("notices when another app has connected", async () => {
  const connectUrl = "https://banana.test/mcp";
  vi.stubGlobal("navigator", {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  const page = () => (
    <ConnectedAppsSubPage
      chatId={42}
      guideOpen={false}
      onGuideOpenChange={onGuideOpenChange}
    />
  );
  trpcMock.queries["connectedApp.list"] = { apps: [APP], connectUrl };
  const { rerender } = render(page());
  fireEvent.click(screen.getByRole("button", { name: "Connect Grok" }));
  fireEvent.click(screen.getByText("Copy link and open Grok"));
  await waitFor(() => expect(openLink).toHaveBeenCalled());
  const grok = { ...APP, id: "a2", name: "Grok (grok.com)" };
  trpcMock.queries["connectedApp.list"] = { apps: [grok, APP], connectUrl };
  rerender(page());
  await waitFor(() =>
    expect(show).toHaveBeenCalledWith({ title: "Grok is connected" })
  );
  expect(screen.queryByText("Copy link and open Grok")).toBeNull();
  vi.unstubAllGlobals();
});

const TWO = [
  { ...APP, id: "a2", createdAt: new Date(2026, 11, 20) },
  { ...APP, createdAt: new Date(2026, 11, 3) },
];

it("puts two connections of one app in one row, and disconnects the right one", async () => {
  const disconnect = trpcMock.onMutation("connectedApp.disconnect");
  showApps(TWO, "https://banana.test/mcp");
  expect(screen.getAllByText("Claude")).toHaveLength(1);
  expect(screen.queryByText("Disconnect")).toBeNull();
  fireEvent.click(screen.getByText("2 connected"));
  expect(screen.getByText("Added 20 Dec 2026")).toBeTruthy();
  fireEvent.click(
    screen.getByRole("button", { name: "Disconnect Claude, Added 3 Dec 2026" })
  );
  fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
  await waitFor(() => expect(disconnect).toHaveBeenCalledWith({ id: "a1" }));
  expect(screen.getByText("Added 20 Dec 2026")).toBeTruthy();
});

it("adds another Claude, and waits for the new one", () => {
  const connectUrl = "https://banana.test/mcp";
  const page = () => (
    <ConnectedAppsSubPage
      chatId={42}
      guideOpen
      onGuideOpenChange={onGuideOpenChange}
    />
  );
  onGuideOpenChange.mockClear();
  trpcMock.queries["connectedApp.list"] = { apps: [APP], connectUrl };
  const { rerender } = render(page());
  fireEvent.click(screen.getByRole("button", { name: /^Claude/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add another" }));
  expect(onGuideOpenChange).toHaveBeenLastCalledWith(true);
  expect(screen.getByText(/Switch to your other Claude account/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add to Claude" }));
  expect(screen.getByText("Waiting for Claude…")).toBeTruthy();
  expect(show).not.toHaveBeenCalled();
  trpcMock.queries["connectedApp.list"] = { apps: TWO, connectUrl };
  rerender(page());
  expect(show).toHaveBeenCalledWith({ title: "Claude is connected" });
  expect(onGuideOpenChange).toHaveBeenLastCalledWith(false);
});

it("copies the link to add another of an app we do not know", async () => {
  const writeText = vi.fn().mockResolvedValue(undefined);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  showApps(
    [{ ...APP, name: "Helper (helper.test)" }],
    "https://banana.test/mcp"
  );
  fireEvent.click(screen.getByRole("button", { name: /^Helper/ }));
  fireEvent.click(screen.getByRole("button", { name: "Add another" }));
  await waitFor(() =>
    expect(writeText).toHaveBeenCalledWith("https://banana.test/mcp")
  );
  vi.unstubAllGlobals();
});
