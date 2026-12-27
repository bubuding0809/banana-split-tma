import { describe, expect, it } from "vitest";
import { matchPick, quickPicks, suggestTitle } from "./quickPicks";

const now = new Date(2026, 11, 27, 15);
const on = (id: string, month: number, day: number) => ({
  id,
  date: new Date(2026, month - 1, day, 9),
});
const expenses = [
  on("a", 12, 27),
  on("b", 12, 21),
  on("c", 12, 20),
  on("d", 11, 3),
];
const pick = (key: string, others: string[] = []) =>
  quickPicks(expenses, new Set(others), now).find((p) => p.key === key);

describe("quick picks", () => {
  it("offers the last seven days, each month and everything", () => {
    expect(pick("week")?.ids).toEqual(["a", "b"]);
    expect(pick("2026-12")).toMatchObject({
      label: "December",
      ids: ["a", "b", "c"],
    });
    expect(pick("2026-11")?.ids).toEqual(["d"]);
    expect(pick("all")?.ids).toHaveLength(4);
  });

  it("offers what no other snapshot has, once there is one", () => {
    expect(pick("fresh")).toBeUndefined();
    expect(pick("fresh", ["c", "d"])?.ids).toEqual(["a", "b"]);
    expect(pick("fresh", ["a", "b", "c", "d"])).toBeUndefined();
  });

  it("leaves out a pick that is the same as everything", () => {
    const keys = quickPicks([on("a", 12, 27)], new Set(), now).map(
      (p) => p.key
    );
    expect(keys).toEqual(["all"]);
  });

  it("names the month, or else the dates", () => {
    const picks = quickPicks(expenses, new Set(), now);
    const name = (...ids: string[]) =>
      suggestTitle(expenses, new Set(ids), matchPick(picks, new Set(ids)));
    expect(name("a", "b", "c")).toBe("December 2026");
    expect(name("b", "c")).toBe("20–21 Dec 2026");
    expect(name()).toBeUndefined();
  });
});
