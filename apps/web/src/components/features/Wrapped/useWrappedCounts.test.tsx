// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, renderHook } from "@testing-library/react";
import { StrictMode } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { SceneId } from "@repo/wrapped";
import { useWrappedCounts } from "./useWrappedCounts";

const phone = vi.hoisted(() => ({ startParam: "", online: true }));
const sent = vi.hoisted(() => [] as string[]);
vi.mock("@telegram-apps/sdk-react", () => ({ useLaunchParams: () => phone }));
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
/** Opens the story, goes to the receipt, shares it twice and leaves at once. */
const visit = async () => {
  sent.length = 0;
  const client = new QueryClient();
  const { result, unmount } = renderHook(() => useWrappedCounts(2026, STORY), {
    wrapper: ({ children }) => (
      <StrictMode>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </StrictMode>
    ),
  });
  act(() => {
    result.current.onScene("cover");
    result.current.onScene("answer");
    result.current.onShare();
    result.current.onShare();
  });
  unmount();
  await vi.waitFor(() => expect(client.isMutating()).toBe(0));
  return [...sent].sort();
};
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
});
afterEach(cleanup);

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
