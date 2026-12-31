export const IMPORT_ROW_FIELDS = [
  "payerId",
  "creatorId",
  "description",
  "amount",
  "currency",
  "splitMode",
  "participantIds",
  "customSplits",
  "date",
  "category",
  "categoryId",
] as const;

export const UPDATE_ROW_FIELDS = ["expenseId", ...IMPORT_ROW_FIELDS] as const;

/**
 * Checks the rows of a bulk call (ported from apps/cli/src/commands/expense.ts).
 * Throws on an unknown field, and on a `category` that disagrees with its
 * `categoryId`. The returned rows have only `categoryId`: null for "none", and
 * absent when the row named no category.
 */
export function normalizeBulkRows<Row extends { categoryId?: string | null }>(
  rows: unknown[],
  acceptedFields: readonly string[],
): Row[] {
  return rows.map((row, i) => {
    if (row === null || typeof row !== "object" || Array.isArray(row)) {
      throw new Error(`row ${i}: must be a JSON object`);
    }
    const unknownField = Object.keys(row).find((key) => !acceptedFields.includes(key));
    if (unknownField !== undefined) {
      throw new Error(`row ${i}: unknown field "${unknownField}". Accepted fields: ${acceptedFields.join(", ")}`);
    }

    const { category, categoryId, ...rest } = row as Record<string, unknown>;
    const given = [category, categoryId]
      .filter((value) => value !== undefined)
      .map((value) => (value === "none" ? null : value));
    if (given.length === 2 && given[0] !== given[1]) {
      throw new Error(`row ${i}: "category" and "categoryId" have different values. Use only one of them`);
    }
    // Field types are left to the server's schema.
    return (given.length > 0 ? { ...rest, categoryId: given[0] } : rest) as unknown as Row;
  });
}
