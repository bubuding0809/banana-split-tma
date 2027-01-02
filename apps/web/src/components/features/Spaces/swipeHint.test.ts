import { beforeEach, describe, expect, it, vi } from "vitest";

/** As if the app opens again. */
const open = async () => {
  vi.resetModules();
  return import("./swipeHint");
};

describe("the hint that the lists swipe", () => {
  beforeEach(() => localStorage.clear());

  it("shows once each visit, three times at most", async () => {
    for (let visit = 0; visit < 3; visit++) {
      const hint = await open();
      expect(hint.needsListsHint()).toBe(true);
      hint.saveListsHint();
      expect(hint.needsListsHint()).toBe(false);
    }
    expect((await open()).needsListsHint()).toBe(false);
  });

  it("never shows again after a swipe", async () => {
    (await open()).saveKnowsListsSwipe();
    expect((await open()).needsListsHint()).toBe(false);
  });

  it("waits for the next visit after the walkthrough", async () => {
    const hint = await open();
    hint.skipListsHint();
    expect(hint.needsListsHint()).toBe(false);
    expect((await open()).needsListsHint()).toBe(true);
  });

  it("lets one thing move at a time", async () => {
    const { takeTurn } = await open();
    expect(takeTurn(1000)).toBe(true);
    expect(takeTurn(1000)).toBe(false);
  });
});
