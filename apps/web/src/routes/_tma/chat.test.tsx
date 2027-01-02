import { cleanup, render, screen, waitFor } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Route } from "./chat";

const mocks = vi.hoisted(() => ({
  query: {} as object,
  enter: vi.fn(),
  refetch: vi.fn(),
}));
vi.mock("@telegram-apps/sdk-react", () => import("@/test/telegramSdk"));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options }),
  Outlet: () => <p>the app</p>,
}));
vi.mock("@/components/features/Spaces/tour/Tour", () => ({
  default: () => null,
}));
vi.mock("@/hooks", () => ({ useStartParams: () => null }));
vi.mock("@/components/features/Onboarding/Door", () => ({
  default: ({ isNew }: { isNew: boolean }) => (
    <p>{isNew ? "hello, new one" : "hello again"}</p>
  ),
}));
vi.mock("@/utils/trpc", () => ({
  trpc: {
    user: {
      getUser: {
        useQuery: () => ({ ...mocks.query, refetch: mocks.refetch }),
      },
      enter: { useMutation: () => ({ mutateAsync: mocks.enter }) },
    },
    chat: { getChat: { usePrefetchQuery: vi.fn() } },
  },
}));
beforeEach(() => {
  mocks.enter.mockReset().mockResolvedValue({ canMessage: true });
  mocks.refetch.mockReset();
});
afterEach(cleanup);

const open = (query: object) => {
  mocks.query = query;
  const Layout = (Route as unknown as { options: { component: ComponentType } })
    .options.component;
  render(<Layout />);
};
const user = (data: object) => ({
  status: "success",
  data: { welcomedAt: new Date(), botCanMessage: true, ...data },
});

it("opens for people the bot can message", () => {
  open(user({}));
  expect(screen.getByText("the app")).toBeTruthy();
  expect(mocks.enter).not.toHaveBeenCalled();
});

it("locks nobody out when the API does not say yet", () => {
  open(user({ welcomedAt: undefined, botCanMessage: undefined }));
  expect(screen.getByText("the app")).toBeTruthy();
});

it("welcomes somebody who is not saved", async () => {
  open({ status: "error", error: { data: { code: "NOT_FOUND" } } });
  expect(await screen.findByText("hello, new one")).toBeTruthy();
});

it.each([null, false, true])(
  "welcomes somebody who only was added to a group: %s",
  async (botCanMessage) => {
    open(user({ welcomedAt: null, botCanMessage }));
    expect(await screen.findByText("hello, new one")).toBeTruthy();
    expect(screen.queryByText("the app")).toBeNull();
  }
);

it("asks people who blocked the bot", async () => {
  open(user({ botCanMessage: false }));
  expect(await screen.findByText("hello again")).toBeTruthy();
  expect(mocks.enter).not.toHaveBeenCalled();
});

it("finds out by itself about people who were here before", async () => {
  open(user({ botCanMessage: null }));
  await waitFor(() => expect(mocks.refetch).toHaveBeenCalled());
  expect(mocks.enter).toHaveBeenCalledOnce();
});

it("asks them when the bot turns out not to reach them", async () => {
  mocks.enter.mockResolvedValue({ canMessage: false });
  open(user({ botCanMessage: null }));
  expect(await screen.findByText("hello again")).toBeTruthy();
});

it("stays open with data from before when a check fails", () => {
  open({ ...user({}), status: "error", error: { data: null } });
  expect(screen.getByText("the app")).toBeTruthy();
});

it("closes when nothing can be saved anymore", () => {
  open({
    ...user({}),
    status: "error",
    error: { message: "", data: { initDataExpired: true } },
  });
  expect(screen.queryByText("the app")).toBeNull();
});
