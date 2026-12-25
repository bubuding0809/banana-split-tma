import { z } from "zod";

const window = z.object({
  /** The same months of both years, 1 to 12. */
  fromMonth: z.number(),
  toMonth: z.number(),
  current: z.number(),
  previous: z.number(),
});
/** The most that was owed at once, as the app showed it. */
const debt = z.object({
  userId: z.number(),
  amount: z.number(),
  on: z.string().datetime(),
  /** Still open now. */
  left: z.number(),
});
/** Average time from owing to paying, by amount. */
const speed = z.object({
  userId: z.number(),
  hours: z.number(),
  payments: z.number(),
});
const category = z.object({
  emoji: z.string(),
  title: z.string(),
  count: z.number(),
});

/**
 * What `YearWrap.stats` holds. People and groups are ids: names are looked up
 * when the owner opens it, and only those they may still see. Lists are longer
 * than needed, so there is a next one when the first may not be shown.
 */
export const statsSchema = z.object({
  version: z.literal(2),
  baseCurrency: z.string(),
  asOf: z.string().datetime(),
  /** Typed in by the user. Recurring ones log themselves. */
  logged: z.object({ count: z.number(), lastYear: window.nullable() }),
  /** Expenses the user had a part in, their personal ones included. */
  expenses: z.number(),
  groups: z.number(),
  /** "Top X%". Null when too few people are compared. */
  top: z.object({
    logged: z.number().nullable(),
    expenses: z.number().nullable(),
    groups: z.number().nullable(),
  }),
  shared: z
    .object({ total: z.number(), paid: z.number(), share: z.number() })
    .nullable(),
  /** Most first. */
  owedToMe: z.array(debt),
  /** Quickest first. */
  paidMe: z.array(speed),
  people: z.array(z.object({ userId: z.number(), expenses: z.number() })),
  when: z
    .object({
      hour: z.number(),
      hourCount: z.number(),
      /** 0 is Sunday. */
      weekday: z.number(),
      months: z.array(z.number()).length(12),
    })
    .nullable(),
  habits: z.object({ categories: z.array(category) }),
  /**
   * What the user's own share went to, in whole percents, biggest first. Rows
   * from before 26 December 2026 do not have it.
   */
  spending: z
    .array(category.omit({ count: true }).extend({ percent: z.number() }))
    .default([]),
  /** From the private chat with the bot, not split with anybody. */
  personal: z.object({ count: z.number(), amount: z.number() }).nullable(),
});

export type WrapStats = z.infer<typeof statsSchema>;
