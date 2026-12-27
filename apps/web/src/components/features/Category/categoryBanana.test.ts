import { describe, expect, it } from "vitest";
import { BASE_CATEGORIES } from "@repo/categories";
import { categoryBanana } from "./categoryBanana";

describe("categoryBanana", () => {
  it("has words of its own for every base category", () => {
    const texts = BASE_CATEGORIES.map(({ id }) => categoryBanana(id).text);
    expect(new Set([...texts, categoryBanana("chat:1").text]).size).toBe(
      BASE_CATEGORIES.length + 1
    );
  });
});
