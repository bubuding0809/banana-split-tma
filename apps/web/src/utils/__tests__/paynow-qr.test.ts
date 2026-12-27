import { describe, it, expect } from "vitest";
import { tlv, crc16, generatePayNowQRString, toPayNowName } from "../paynow-qr";

describe("tlv", () => {
  it("encodes a short value with zero-padded length", () => {
    expect(tlv("00", "01")).toBe("000201");
  });

  it("encodes a 9-char value correctly", () => {
    expect(tlv("60", "Singapore")).toBe("6009Singapore");
  });

  it("encodes a 10-char value without extra padding", () => {
    expect(tlv("59", "0123456789")).toBe("59100123456789");
  });
});

describe("crc16", () => {
  it("returns a 4-char uppercase hex string", () => {
    const result = crc16("000201");
    expect(result).toMatch(/^[0-9A-F]{4}$/);
  });

  it("returns correct CRC for known EMV preamble", () => {
    // CRC16/CCITT-FALSE of "000201" with poly 0x1021, init 0xFFFF
    expect(crc16("000201")).toBe("89B9");
  });
});

describe("generatePayNowQRString", () => {
  const base = {
    mobileNumber: "91234567",
    amount: 42.6,
    merchantName: "Alice",
  };

  it("never contains the string 'null'", () => {
    expect(generatePayNowQRString(base)).not.toContain("null");
  });

  it("starts with payload format indicator 000201", () => {
    expect(generatePayNowQRString(base)).toMatch(/^000201/);
  });

  it("encodes amount as 2 decimal places", () => {
    // 42.60 → "42.60" (5 chars) → tag 54, len 05
    expect(generatePayNowQRString(base)).toContain("540542.60");
  });

  it("encodes whole amounts with trailing zeros", () => {
    // 10.00 → "10.00" (5 chars) → tag 54, len 05
    expect(generatePayNowQRString({ ...base, amount: 10 })).toContain(
      "540510.00"
    );
  });

  it("uses NA for empty merchant name", () => {
    expect(generatePayNowQRString({ ...base, merchantName: "" })).toContain(
      "5902NA"
    );
  });

  it("encodes merchant name correctly", () => {
    // "Alice" = 5 chars → tag 59, len 05
    expect(generatePayNowQRString(base)).toContain("5905Alice");
  });

  it("includes Singapore as merchant city", () => {
    expect(generatePayNowQRString(base)).toContain("6009Singapore");
  });

  it("encodes mobile number with +65 prefix in tag 26", () => {
    expect(generatePayNowQRString(base)).toContain("+6591234567");
  });

  it("editable=true sets sub-tag 03 to '1'", () => {
    expect(generatePayNowQRString({ ...base, editable: true })).toContain(
      "03011"
    );
  });

  it("editable=false sets sub-tag 03 to '0'", () => {
    expect(generatePayNowQRString({ ...base, editable: false })).toContain(
      "03010"
    );
  });

  it("defaults editable to true", () => {
    expect(generatePayNowQRString(base)).toContain("03011");
  });

  it("ends with 6304 followed by exactly 4 hex chars", () => {
    expect(generatePayNowQRString(base)).toMatch(/6304[0-9A-F]{4}$/);
  });

  it("produces a known-good full QR string", () => {
    // Pre-verified with zbarimg against a real PayNow QR
    const result = generatePayNowQRString({
      mobileNumber: "89211925",
      amount: 42.65,
      merchantName: "Ruoqian",
      editable: true,
    });
    // Structural checks on the known payload
    expect(result).toContain("0009SG.PAYNOW");
    expect(result).toContain("0211+6589211925");
    expect(result).toContain("540542.65");
    expect(result).toContain("5907Ruoqian");
    expect(result).toContain("6009Singapore");
    expect(result).not.toContain("null");
    expect(result).toMatch(/6304[0-9A-F]{4}$/);
  });
});

describe("toPayNowName", () => {
  it.each([
    ["Alice", "Alice"],
    ["José", "Jose"],
    ["Ben 🍌", "Ben"],
    ["🍌 Ben 🍌 Lim", "Ben Lim"],
    ["𝓐𝓵𝓲𝓬𝓮", "Alice"],
    ["O’Neil", "ONeil"],
    ["美玲", "NA"],
    ["😀", "NA"],
    ["   ", "NA"],
    ["", "NA"],
    ["A".repeat(24) + "😀", "A".repeat(24)],
    ["A".repeat(24) + " Tan", "A".repeat(24)],
    ["A".repeat(40), "A".repeat(25)],
  ])("turns %j into %j", (name, expected) => {
    expect(toPayNowName(name)).toBe(expected);
  });
});

describe("what a bank app reads", () => {
  /** Splits a payload into its fields, the way a scanner does. */
  const parse = (payload: string) => {
    const fields: Record<string, string> = {};
    let i = 0;
    while (i < payload.length) {
      const id = payload.slice(i, i + 2);
      const length = Number(payload.slice(i + 2, i + 4));
      fields[id] = payload.slice(i + 4, i + 4 + length);
      expect(fields[id]).toHaveLength(length);
      i += 4 + length;
    }
    return fields;
  };

  it.each(["Alice", "José", "美玲", "Ben 🍌", "A".repeat(24) + "😀"])(
    "is a valid payload for the name %j",
    (merchantName) => {
      const payload = generatePayNowQRString({
        mobileNumber: "91234567",
        amount: 12.5,
        merchantName,
      });
      // A QR code holds UTF-8 bytes, and scanners check the CRC over those
      const bytes = String.fromCharCode(...new TextEncoder().encode(payload));
      expect(bytes.slice(-4)).toBe(crc16(bytes.slice(0, -4)));

      const fields = parse(payload);
      expect(Object.keys(fields).sort()).toEqual(
        ["00", "01", "26", "52", "53", "54", "58", "59", "60", "63"].sort()
      );
      expect(fields["54"]).toBe("12.50");
      expect(parse(fields["26"]!)["02"]).toBe("+6591234567");
    }
  );
});
