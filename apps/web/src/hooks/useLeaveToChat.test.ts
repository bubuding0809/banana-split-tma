import { createElement, useRef } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  forgetLastPlace,
  useLastPlace,
} from "@/components/features/Chat/lastPlace";
import { useBackToChat, useLeaveToChat } from "./useLeaveToChat";

const navigate = vi.hoisted(() => vi.fn());
const search = vi.hoisted(() => ({ now: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => navigate,
  useSearch: () => search.now,
}));

const Page = ({ chatId }: { chatId?: number }) => {
  const sheet = useRef<HTMLElement>(null);
  useLastPlace(chatId, sheet);
  return createElement(
    "div",
    { "data-testid": "page" },
    createElement(
      "section",
      { ref: sheet },
      createElement("div", { "data-slot": "tab-pane", "data-testid": "tab" })
    )
  );
};

afterEach(cleanup);
beforeEach(() => {
  forgetLastPlace();
  search.now = {};
});

it("goes to the group it was in, however the app was opened", () => {
  useLeaveToChat(-100)({ title: "" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat/$chatId",
    params: { chatId: "-100" },
    search: { title: "" },
  });
  useLeaveToChat(7)({ title: "" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat",
    search: { title: "" },
  });
});

it("goes back to the tab and filters that were open, scrolled as far", () => {
  search.now = {
    selectedTab: "groups",
    sortOrder: "asc",
    openCounterpartyId: "5",
  };
  const page = render(createElement(Page));
  page.getByTestId("page").scrollTop = 120;
  page.getByTestId("tab").scrollTop = 340;
  page.unmount();

  // Also from a page about a group that was opened from your own.
  void useBackToChat(-100)({ selectedTab: "transaction" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat",
    search: { title: "", selectedTab: "groups", sortOrder: "asc" },
  });
  const again = render(createElement(Page));
  expect(again.getByTestId("page").scrollTop).toBe(120);
  expect(again.getByTestId("tab").scrollTop).toBe(340);
});

it("opens another group, and a page after saving, at the top", () => {
  const page = render(createElement(Page, { chatId: -100 }));
  page.getByTestId("tab").scrollTop = 340;
  page.unmount();
  const other = render(createElement(Page, { chatId: -200 }));
  expect(other.getByTestId("tab").scrollTop).toBe(0);
  other.getByTestId("tab").scrollTop = 50;
  other.unmount();
  void useLeaveToChat(-200)({ selectedTab: "transaction" });
  const saved = render(createElement(Page, { chatId: -200 }));
  expect(saved.getByTestId("tab").scrollTop).toBe(0);
});

it("knows only the tab after a reload", () => {
  void useBackToChat(-100)({ selectedTab: "transaction" });
  expect(navigate).toHaveBeenLastCalledWith({
    to: "/chat/$chatId",
    params: { chatId: "-100" },
    search: { title: "", selectedTab: "transaction" },
  });
});
