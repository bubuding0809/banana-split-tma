export const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function requireField<T>(value: T | undefined, name: string): NonNullable<T> {
  if (value === undefined || value === null || value === "") {
    throw new Error(`${name} is required`);
  }
  return value as NonNullable<T>;
}

export function parseNumber(value: string | number, field: string): number {
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) throw new Error(`${field} must be a valid number`);
  return n;
}

export function parsePositiveNumber(value: string | number, field: string): number {
  const n = parseNumber(value, field);
  if (n <= 0) throw new Error(`${field} must be a positive number`);
  return n;
}

export function parseCommaSeparatedNumbers(value: string, field: string): number[] {
  const parts = value.split(",").map((s) => s.trim());
  const ids = parts.map(Number);
  // Number("") is 0, so "1,2," would add a user 0.
  if (parts.includes("") || ids.some(Number.isNaN)) {
    throw new Error(`${field} must be comma-separated numbers`);
  }
  return ids;
}

/** Raycast AI passes booleans as text. Anything unclear is an error, not "false". */
export function parseBoolean(value: string | boolean, field: string): boolean {
  const text = String(value).trim().toLowerCase();
  if (text !== "true" && text !== "false") {
    throw new Error(`${field} must be true or false, not "${value}"`);
  }
  return text === "true";
}

/** For confirmations, which show the value before the tool checks it. */
export function describeBoolean(value: string | boolean | undefined): string {
  if (value === undefined) return "no";
  const text = String(value).trim().toLowerCase();
  return text === "true" ? "yes" : text === "false" ? "no" : `not valid: ${value}`;
}

export function parseJsonArray<T>(value: string, field: string): T[] {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) throw new Error("not an array");
    return parsed as T[];
  } catch {
    throw new Error(`${field} must be a valid JSON array`);
  }
}
