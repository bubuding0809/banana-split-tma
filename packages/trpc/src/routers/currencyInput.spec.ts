import { describe, expect, it } from "vitest";
import type { z } from "zod";
import { appRouter } from "../root.js";

/** Every field of an input that takes a currency, wherever it is nested. */
function currencyFields(
  type: z.ZodTypeAny,
  path = ""
): { path: string; field: z.ZodTypeAny }[] {
  const def = type._def;
  if (def.shape) {
    return Object.entries(def.shape() as Record<string, z.ZodTypeAny>).flatMap(
      ([key, field]) =>
        /currenc(y|ies)$/i.test(key)
          ? leaves(field, `${path}.${key}`)
          : currencyFields(field, `${path}.${key}`)
    );
  }
  const inner = def.innerType ?? def.schema ?? def.type;
  return inner?._def ? currencyFields(inner, path) : [];
}

/** A list of currencies is checked by its items, a list of rows by its rows. */
function leaves(field: z.ZodTypeAny, path: string) {
  let type = field;
  while (type._def.typeName === "ZodOptional") type = type._def.innerType;
  return type._def.typeName === "ZodArray"
    ? [{ path: `${path}[]`, field: type._def.type as z.ZodTypeAny }]
    : [{ path, field }];
}

const fields = Object.entries(
  appRouter._def.procedures as unknown as Record<
    string,
    { _def: { inputs: z.ZodTypeAny[] } }
  >
).flatMap(([name, procedure]) =>
  procedure._def.inputs.flatMap((input) => currencyFields(input, name))
);

describe("currency codes in every API input", () => {
  it("finds the fields", () => {
    expect(fields.length).toBeGreaterThan(20);
  });

  // Amounts are stored and looked up by the exact code, so "sgd" next to
  // "SGD" would be a second currency with its own balances.
  it.each(fields.map(({ path, field }) => [path, field] as const))(
    "%s reads lowercase as uppercase",
    (_path, field) => {
      expect(field.parse("sgd")).toBe("SGD");
    }
  );
});
