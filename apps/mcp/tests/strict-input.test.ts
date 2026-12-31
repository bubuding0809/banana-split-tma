import { beforeAll, describe, expect, it } from "vitest";
import { asAlice, connect, GROUP } from "./helpers.js";

type Schema = { [key: string]: unknown };

/** Every object in a JSON schema, with where it is. */
function objectsIn(schema: unknown, path = "input"): [string, Schema][] {
  if (typeof schema !== "object" || schema === null) return [];
  const node = schema as Schema;
  const found: [string, Schema][] = node.properties ? [[path, node]] : [];
  return found.concat(
    Object.entries(node).flatMap(([key, value]) =>
      objectsIn(value, `${path}.${key}`)
    )
  );
}

describe("input that a tool does not know", () => {
  let t: Awaited<ReturnType<typeof connect>>;
  let tools: { name: string; inputSchema: Schema }[];
  beforeAll(async () => {
    t = await connect(asAlice);
    tools = (await t.client.listTools()).tools;
  });

  it("is refused by every tool, before anything is read or saved", async () => {
    const withInput = tools.filter(
      ({ inputSchema }) =>
        Object.keys((inputSchema.properties as Schema) ?? {}).length > 0
    );
    expect(withInput.length).toBeGreaterThan(30);
    for (const { name } of withInput) {
      const { isError, text } = await t.call(name, { no_such_input: 1 });
      expect(isError, name).toBe(true);
      expect(text, name).toContain("'no_such_input'");
    }
    expect(t.calls).toEqual([]);
  });

  it("is ruled out by the listed schema, in rows too", () => {
    for (const { name, inputSchema } of tools) {
      for (const [path, object] of objectsIn(inputSchema)) {
        if (Object.keys(object.properties as Schema).length === 0) continue;
        expect(object.additionalProperties, `${name} ${path}`).toBe(false);
      }
    }
  });

  it.each([
    [
      "banana_bulk_import_expenses",
      {
        payer_id: 1,
        description: "Lunch",
        amount: 10,
        split_mode: "EQUAL",
        participant_ids: [1, 2],
        categoryId: "base:food",
      },
    ],
    ["banana_bulk_update_expenses", { expense_id: "x", categoryId: null }],
  ])("%s names the row", async (tool, row) => {
    const { isError, text } = await t.call(tool, {
      chat_id: GROUP,
      expenses: [row],
    });
    expect(isError).toBe(true);
    expect(text).toContain("expenses.0: Unrecognized key(s)");
    expect(text).toContain("'categoryId'");
    expect(t.calls).toEqual([]);
  });
});
