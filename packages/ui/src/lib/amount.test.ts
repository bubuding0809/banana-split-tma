import { describe, expect, it } from "vitest";
import { parseAmountInput } from "./amount";

describe("parseAmountInput", () => {
  it.each([
    ["", ""],
    ["12", "12"],
    ["12.", "12."],
    ["12.5", "12.5"],
    ["0.10", "0.10"],
    [".5", "0.5"],
    ["007", "7"],
    ["0", "0"],
    ["00", "0"],
    ["12,5", "12.5"],
    ["1,234.50", "1234.50"],
    [" 8 ", "8"],
  ])("turns %j into %j", (raw, expected) => {
    expect(parseAmountInput(raw)).toBe(expected);
  });

  it.each(["abc", "-5", "1.2.3", "1.234", "1e5", "12345678901", "$5"])(
    "rejects %j",
    (raw) => {
      expect(parseAmountInput(raw)).toBeNull();
    }
  );

  it("takes no decimals for currencies like yen", () => {
    expect(parseAmountInput("1200", { decimals: 0 })).toBe("1200");
    expect(parseAmountInput("1200.", { decimals: 0 })).toBe("1200");
    expect(parseAmountInput("12.5", { decimals: 0 })).toBeNull();
  });
});
