import { act, cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { endTour, isTouring } from "./tour";

const mocks = vi.hoisted(() => ({
  path: "/chat",
  groups: [{}, {}] as object[],
  startParam: undefined as string | undefined,
  params: null as object | null,
  cloud: "",
  get: vi.fn(),
  set: vi.fn(),
  hasCloud: true,
}));
vi.mock("../useMyGroups", () => ({
  useMyGroups: () => ({ data: { groups: mocks.groups } }),
}));
vi.mock("@/hooks", () => ({ useStartParams: () => mocks.params }));
vi.mock("@tanstack/react-router", () => ({
  useLocation: () => ({ pathname: mocks.path }),
}));
vi.mock("@telegram-apps/sdk-react", () => ({
  useLaunchParams: () => ({ startParam: mocks.startParam }),
  initData: { user: () => ({ id: 7 }) },
  cloudStorage: {
    getItem: Object.assign(mocks.get, { isAvailable: () => mocks.hasCloud }),
    setItem: Object.assign(mocks.set, { isAvailable: () => mocks.hasCloud }),
  },
}));

/** As if the app was just opened. */
const open = async () => {
  vi.resetModules();
  const [{ default: FirstVisit }, seen, tour] = await Promise.all([
    import("./FirstVisit"),
    import("./seen"),
    import("./tour"),
  ]);
  const view = render(<FirstVisit />);
  await act(async () => {});
  return {
    ...seen,
    isTouring: tour.isTouring,
    go: async (path: string) => {
      mocks.path = path;
      view.rerender(<FirstVisit />);
      await act(async () => {});
    },
  };
};

describe("the first visit", () => {
  beforeEach(() => {
    localStorage.clear();
    Object.assign(mocks, {
      path: "/chat",
      groups: [{}, {}],
      startParam: undefined,
      params: null,
      hasCloud: true,
    });
    mocks.get.mockReset().mockResolvedValue("");
    mocks.set.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => {
    cleanup();
    endTour();
    expect(isTouring()).toBe(false);
  });

  it("starts by itself, and only once", async () => {
    const first = await open();
    expect(first.isTouring()).toBe(true);
    first.saveSeen();
    expect(mocks.set).toHaveBeenCalledOnce();
    cleanup();
    expect((await open()).isTouring()).toBe(false);
  });

  it("knows what someone saw on another device", async () => {
    mocks.get.mockResolvedValue("1");
    expect((await open()).isTouring()).toBe(false);
  });

  it("waits for another time when Telegram does not answer", async () => {
    mocks.get.mockRejectedValue(new Error("timeout"));
    expect((await open()).isTouring()).toBe(false);
    expect(localStorage.length).toBe(0);
  });

  it("works in an old Telegram too", async () => {
    mocks.hasCloud = false;
    expect((await open()).isTouring()).toBe(true);
  });

  it("leaves people alone who come for something else", async () => {
    mocks.startParam = "v1_g_-1_e_2";
    mocks.params = { chat_id: -1, entity_type: "e", entity_id: "2" };
    expect((await open()).isTouring()).toBe(false);
    cleanup();
    mocks.startParam = "wrapped2026";
    mocks.params = null;
    expect((await open()).isTouring()).toBe(false);
  });

  it("starts in a group that was opened from Telegram", async () => {
    mocks.startParam = "v1_g_-1";
    mocks.params = { chat_id: -1, chat_type: "g" };
    mocks.path = "/chat/-1";
    expect((await open()).isTouring()).toBe(true);
  });

  it("waits while they do something else", async () => {
    mocks.path = "/chat/-1/add-expense";
    const app = await open();
    expect(app.isTouring()).toBe(false);
    await app.go("/chat");
    expect(app.isTouring()).toBe(true);
  });

  it("does not start without any groups", async () => {
    mocks.groups = [];
    expect((await open()).isTouring()).toBe(false);
  });
});
