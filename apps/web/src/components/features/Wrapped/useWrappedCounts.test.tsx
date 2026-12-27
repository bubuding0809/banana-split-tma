// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SceneId } from "@repo/wrapped";

const phone = vi.hoisted(() => ({ startParam: "", online: true }));
const sent = vi.hoisted(() => [] as string[]);
vi.mock("@telegram-apps/sdk-react", () => ({
  useLaunchParams: () => phone,
  retrieveLaunchParams: () => phone,
}));
// The real thing, because it matters which of its callbacks still come.
vi.mock("@/utils/trpc", async () => {
  const { useMutation } = await import("@tanstack/react-query");
  const send = async ({ events }: { events: string[] }) => {
    await Promise.resolve();
    if (!phone.online) throw new Error("offline");
    sent.push(...events);
  };
  return {
    trpc: {
      wrapped: {
        countWrapped: {
          useMutation: (options: object) =>
            useMutation({ ...options, mutationFn: send }),
        },
      },
    },
  };
});

const STORY: SceneId[] = ["cover", "answer"];
/** What the phone tells while `use` is on the screen, in a fresh app. */
const during = async (
  use: (hooks: typeof import("./useWrappedCounts")) => () => void
) => {
  sent.length = 0;
  vi.resetModules();
  const hooks = await import("./useWrappedCounts");
  const client = new QueryClient();
  const { result, unmount } = renderHook(() => use(hooks), {
    wrapper: ({ children }) => (
      <StrictMode>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </StrictMode>
    ),
  });
  act(() => result.current());
  unmount();
  await vi.waitFor(() => expect(client.isMutating()).toBe(0));
  return [...sent].sort();
};
/** Opens the story, goes to the receipt, shares it twice and leaves at once. */
const visit = () =>
  during(({ useWrappedCounts }) => {
    const { onScene, onShare } = useWrappedCounts(2026, STORY);
    return () => {
      onScene("cover");
      onScene("answer");
      onShare();
      onShare();
    };
  });
const openApp = () =>
  during(({ useEarlierOpen }) => {
    useEarlierOpen();
    return () => {};
  });
const ALL = [
  "has:answer",
  "has:cover",
  "open:message",
  "seen:answer",
  "seen:cover",
  "share",
  "share:answer",
];

beforeEach(() => {
  localStorage.clear();
  phone.startParam = "wrapped2026";
  phone.online = true;
  vi.useFakeTimers({ now: new Date("2026-12-27"), toFake: ["Date"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

it("tells each thing once, also when they come back another way", async () => {
  expect(await visit()).toEqual(ALL);
  phone.startParam = "";
  expect(await visit()).toEqual([]);
});

it("tells it later when there was no connection", async () => {
  phone.online = false;
  await visit();
  phone.online = true;
  expect(await visit()).toEqual(ALL);
});

it("counts an open from before we counted, once", async () => {
  phone.startParam = "";
  expect(await openApp()).toEqual([]);
  localStorage.setItem("wrapped-opened", "2026");
  expect(await openApp()).toEqual(["open:before"]);
  expect(await openApp()).toEqual([]);
  // Where they came from is no longer the first time.
  expect(await visit()).toEqual(ALL.filter((e) => !e.startsWith("open:")));
});

it("does not count an open twice when they come for it", async () => {
  localStorage.setItem("wrapped-opened", "2026");
  expect(await openApp()).toEqual([]);
  expect(await visit()).toEqual(ALL);
  phone.startParam = "";
  expect(await openApp()).toEqual([]);
});
