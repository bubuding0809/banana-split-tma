import { describe, expect, it } from "vitest";
import { formatCurrencyWithCode } from "../financial";

describe("formatCurrencyWithCode", () => {
  it("shows cents only where a currency has them, or a split needs them", () => {
    expect(formatCurrencyWithCode(12, "USD")).toBe("$12.00");
    expect(formatCurrencyWithCode(4800, "JPY")).toBe("¥4,800");
    expect(formatCurrencyWithCode(5066.6667, "JPY")).toBe("¥5,066.67");
  });
});
