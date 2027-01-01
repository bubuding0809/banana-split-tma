import { expect, it, vi } from "vitest";
import { inOrder } from "./useMyGroups";

vi.mock("@/utils/trpc", () => import("@/test/trpcMock"));

const group = (title: string, owe: number, owed: number, day?: string) => ({
  chatId: -1,
  title,
  memberCount: 2,
  owe,
  owed,
  net: owed - owe,
  lastExpenseAt: day ? new Date(day) : null,
});

it("puts big amounts first, whoever owes, and then recent groups", () => {
  const groups = [
    group("never used", 0, 0),
    group("old", 0, 0, "2026-01-01"),
    group("recent", 0, 0, "2026-12-01"),
    group("evens out", 10, 10),
    group("small", 0, 5),
    group("big debt", 80, 0),
  ];
  expect(inOrder(groups).map(({ title }) => title)).toEqual([
    "big debt",
    "small",
    "evens out",
    "recent",
    "old",
    "never used",
  ]);
});
