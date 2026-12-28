import type { Db } from "../trpc.js";

/**
 * Settings of the whole app that must change without a deploy. They are rows in
 * the `AppSetting` table, and a missing row is the normal state.
 */

/**
 * Whether simplified debts use `steadySimplify`. To go back to the order from
 * before, for everybody and at once:
 *
 *   INSERT INTO "AppSetting" ("key", "value") VALUES ('simplifyOrder', 'old')
 *   ON CONFLICT ("key") DO UPDATE SET "value" = 'old';
 *
 * Deleting the row turns it on again. Balances do not depend on it.
 */
export async function usesSteadyOrder(db: Pick<Db, "appSetting">) {
  const row = await db.appSetting.findUnique({
    where: { key: "simplifyOrder" },
    select: { value: true },
  });
  return row?.value !== "old";
}
