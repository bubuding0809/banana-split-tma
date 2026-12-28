import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

// A second one with the same name silently replaces the first.
it("names every animation once", () => {
  const css = readFileSync("src/index.css", "utf8");
  const names = [
    ...css.matchAll(/(@keyframes |--animate-)([\w-]+)\s*[:{]/g),
  ].map(([, kind, name]) => `${kind}${name}`);
  expect(names.length).toBeGreaterThan(20);
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});
