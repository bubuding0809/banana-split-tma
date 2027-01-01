// @vitest-environment happy-dom
import { act, cleanup, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { saveOpened } from "./opened";

const burst = vi.hoisted(() => vi.fn(() => () => {}));
vi.mock("./confetti", () => ({ burst }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    ref,
    children,
  }: {
    ref: React.Ref<HTMLAnchorElement>;
    children: ReactNode;
  }) => <a ref={ref}>{children}</a>,
}));
vi.mock("@telegram-apps/sdk-react", () => ({ hapticFeedback: {} }));
vi.mock("@repo/wrapped/Banana", () => ({ prefersCalm: () => false }));
const status = vi.hoisted(() => ({ year: 2026, available: true }));
vi.mock("@/utils/trpc", () => ({
  trpc: { wrapped: { getStatus: { useQuery: () => ({ data: status }) } } },
}));

/** Loads the module again, like opening the app does. */
const openApp = async () => {
  vi.resetModules();
  const { default: WrappedStory, useWrappedStory } =
    await import("./WrappedStory");
  const Strip = () => {
    const story = useWrappedStory();
    return story && <WrappedStory {...story} />;
  };
  const show = () => {
    const page = render(<Strip />);
    act(() => vi.advanceTimersByTime(1000));
    return page;
  };
  return show;
};

describe("the confetti", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    burst.mockClear();
    status.available = true;
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("bursts once each time the app opens", async () => {
    const show = await openApp();
    show().unmount();
    show();
    expect(burst).toHaveBeenCalledTimes(1);
    (await openApp())();
    expect(burst).toHaveBeenCalledTimes(2);
  });

  it("stops when their Wrapped was opened", async () => {
    saveOpened(2026);
    (await openApp())();
    expect(burst).not.toHaveBeenCalled();
  });

  it("is only for people who have one", async () => {
    status.available = false;
    (await openApp())();
    expect(burst).not.toHaveBeenCalled();
  });
});
