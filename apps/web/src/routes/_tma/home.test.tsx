import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentType } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { encodeV1DeepLink } from "@dko/trpc/src/utils/deepLinkProtocol";
import { ADD_NUMBER_PARAM } from "@dko/trpc/src/utils/counterpartyDeepLink";
import { NEW_HOME_PARAM } from "@dko/trpc/src/utils/newHomeParam";
import { Route } from "./home";

const launch = vi.hoisted(() => ({
  startParam: undefined as string | undefined,
}));

vi.mock("@telegram-apps/sdk-react", () => ({
  initData: { user: {} },
  useLaunchParams: () => launch,
  useSignal: () => ({ id: 286 }),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({ options }),
  Navigate: ({
    to,
    params,
    search,
  }: {
    to: string;
    params?: { chatId: string };
    search?: { addNumber?: boolean; tour?: boolean };
  }) => (
    <p>
      {to.replace("$chatId", params?.chatId ?? "")}
      {search?.addNumber && "?addNumber"}
      {search?.tour && "?tour"}
    </p>
  ),
}));

vi.mock("@/components/telegram/GroupLoadingScreen", () => ({
  default: () => <div data-testid="outline" />,
}));

const legacy = (params: object) => btoa(JSON.stringify(params));

const opens = (startParam?: string) => {
  launch.startParam = startParam;
  const Home = (Route as unknown as { options: { component: ComponentType } })
    .options.component;
  render(<Home />);
  return screen.getByText(/^\//).textContent;
};

describe("where a link opens the app", () => {
  afterEach(cleanup);

  it.each([
    ["no link", undefined, "/chat"],
    ["a personal link", encodeV1DeepLink(286n, "p"), "/chat"],
    ["a friend who wants to pay", ADD_NUMBER_PARAM, "/chat?addNumber"],
    ["the walkthrough", NEW_HOME_PARAM, "/chat?tour"],
    ["a group link", encodeV1DeepLink(-100n, "g"), "/chat/-100"],
    [
      "an old group link",
      legacy({ chat_id: -100, chat_type: "g" }),
      "/chat/-100",
    ],
    [
      "an old personal link",
      legacy({ chat_id: 286, chat_type: "private" }),
      "/chat",
    ],
    [
      "a private chat marked as a group",
      legacy({ chat_id: "286", chat_type: "g" }),
      "/chat",
    ],
  ])("%s", (_name, startParam, page) => {
    expect(opens(startParam)).toBe(page);
  });
});
