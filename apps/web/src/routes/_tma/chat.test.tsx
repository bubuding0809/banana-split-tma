import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { Route } from "./chat";

const query = vi.hoisted(() => ({ current: {} as object }));
vi.mock("@telegram-apps/sdk-react", () => ({
  initData: { user: {} },
  openTelegramLink: vi.fn(),
  useSignal: () => ({ id: 7 }),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options }),
  Outlet: () => <p>the app</p>,
}));
vi.mock("@/components/telegram/MessageScreen", () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));
vi.mock("@/hooks", () => ({ useStartParams: () => null }));
vi.mock("@/hooks/useBottomButton", () => ({ useBottomButton: vi.fn() }));
vi.mock("@/components/features/User/RequestPhoneNumberPage", () => ({
  default: () => <p>phone</p>,
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    user: { getUser: { useQuery: () => query.current } },
    chat: { getChat: { usePrefetchQuery: vi.fn() } },
  },
}));
afterEach(cleanup);

const open = (current: object) => {
  query.current = current;
  const Layout = (Route as unknown as { options: { component: ComponentType } })
    .options.component;
  render(<Layout />);
};
const user = (data: object) => ({
  status: "success",
  data: { phoneNumber: null, phoneNumberRequested: true, ...data },
});

it("opens for people the bot can message", () => {
  open(user({ botCanMessage: true }));
  expect(screen.getByText("the app")).toBeTruthy();
});

it("sends somebody a group added to the bot first", () => {
  open(user({ botCanMessage: false, phoneNumberRequested: false }));
  expect(screen.getByText(/You seem new here/)).toBeTruthy();
});

it.each([false, null])("asks a returning person to start it: %s", (can) => {
  open(user({ botCanMessage: can }));
  expect(screen.getByText(/Say hi to the bot/)).toBeTruthy();
});

it("locks nobody out when the API does not say yet", () => {
  open(user({}));
  expect(screen.getByText("the app")).toBeTruthy();
});

it("still welcomes somebody who is not saved", () => {
  open({ status: "error", error: { data: { code: "NOT_FOUND" } } });
  expect(screen.getByText(/You seem new here/)).toBeTruthy();
});
