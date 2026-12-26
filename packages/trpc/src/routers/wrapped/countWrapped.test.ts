import { describe, expect, it, vi } from "vitest";
import type { Db } from "../../trpc.js";
import { countWrapped, getWrapCounts } from "./countWrapped.js";

const NOW = new Date("2026-12-26T12:00:00Z");
const mockDb = (released: number) => ({
  yearWrap: { count: vi.fn().mockResolvedValue(released) },
  $executeRaw: vi.fn(),
  wrapCount: { findMany: vi.fn() },
});
const asDb = (db: ReturnType<typeof mockDb>) => db as unknown as Db;

describe("counting", () => {
  it("counts each thing once and does not store who it was", async () => {
    const db = mockDb(1);
    await countWrapped(
      4242,
      asDb(db),
      ["seen:cover", "open:card", "seen:cover"],
      NOW
    );
    const [, ...values] = db.$executeRaw.mock.calls[0]!;
    expect(values).toEqual([2026, ["open:card", "seen:cover"]]);
  });

  it("ignores people without a Wrapped", async () => {
    const db = mockDb(0);
    await countWrapped(1, asDb(db), ["open:card"], NOW);
    expect(db.$executeRaw).not.toHaveBeenCalled();
  });

  it("gives the totals in the order of the slides", async () => {
    const db = mockDb(1);
    const row = (event: string, count: number, since = NOW) => ({
      year: 2026,
      event,
      count,
      since,
    });
    const first = new Date("2026-12-26T11:00:00Z");
    db.wrapCount.findMany.mockResolvedValue([
      row("open:message", 5),
      row("has:split", 4),
      row("seen:split", 3, first),
    ]);
    const counts = await getWrapCounts(asDb(db), NOW);
    expect(counts).toMatchObject({ since: first, fromMessage: 5, fromCard: 0 });
    expect(counts.slides[1]).toEqual({
      id: "split",
      has: 4,
      seen: 3,
      shared: 0,
    });
  });
});
