import { describe, expect, it } from "vitest";
import { BASE_CATEGORIES } from "./base.js";
import { agreedCategory, buildSuggestPrompt } from "./suggest.js";

const base = BASE_CATEGORIES.map(({ id, title }) => ({ id, title }));
const options = [...base, { id: "chat:cat", title: "Mochi the cat" }];

describe("agreedCategory", () => {
  it.each([
    ["both the same", ["Food", "Food"], "base:food"],
    ["other ways to write it", ['"food"', " **Food**.\n"], "base:food"],
    ["their own", ["Mochi the cat", "mochi the cat"], "chat:cat"],
    ["different", ["Food", "Travel"], null],
    ["one unsure", ["Food", "none"], null],
    ["both unsure", ["none", "none"], null],
    ["one missing", ["Food", null], null],
    ["not a category", ["Snacks", "Snacks"], null],
    ["a whole sentence", ["It is Food", "It is Food"], null],
    ["no answers", [], null],
  ])("%s", (_name, answers, expected) => {
    expect(agreedCategory(answers, options)).toBe(expected);
  });

  it("takes the group's own category when it has a base one's name", () => {
    const own = { id: "chat:food", title: "food" };
    for (const list of [
      [own, ...base],
      [...base, own],
    ])
      expect(agreedCategory(["Food", "Food"], list)).toBe("chat:food");
  });
});

describe("buildSuggestPrompt", () => {
  it("names each category, the group's own ones and its past expenses", () => {
    const prompt = buildSuggestPrompt({
      description: "cat litter",
      options,
      examples: [{ description: "vet\nvisit", categoryTitle: "Mochi the cat" }],
    });
    for (const { title } of options) expect(prompt).toContain(`\n- ${title}: `);
    expect(prompt).toContain("own categories: Mochi the cat.");
    expect(prompt).toContain("- vet visit = Mochi the cat");
    expect(prompt).toContain('Expense: "cat litter"');
  });

  it("leaves out what the group does not have", () => {
    const prompt = buildSuggestPrompt({
      description: "ramen",
      options: base,
      examples: [],
    });
    expect(prompt).not.toContain("own categories:");
    expect(prompt).not.toContain("past expenses");
  });
});
