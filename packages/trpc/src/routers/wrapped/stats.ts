import { z } from "zod";

const window = z.object({
  /** The same months of both years, 1 to 12. */
  fromMonth: z.number(),
  toMonth: z.number(),
  current: z.number(),
  previous: z.number(),
});
const flow = z.object({ count: z.number(), amount: z.number() });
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
  version: z.literal(1),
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
  /** What the user covered for somebody, and the other way round. */
  covered: z.array(
    z.object({ userId: z.number(), given: z.number(), received: z.number() })
  ),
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
  trips: z.array(
    z.object({ chatId: z.number(), expenses: z.number(), total: z.number() })
  ),
  habits: z.object({
    transit: z.number(),
    coffee: z.number(),
    recurring: z.number(),
    categories: z.array(category),
  }),
  /** From the private chat with the bot, which nobody else can see. */
  personal: flow.extend({ category: category.nullable() }).nullable(),
  settled: z
    .object({ received: flow, sent: flow, nudges: z.number() })
    .nullable(),
  openTabs: z.array(
    z.object({ chatId: z.number(), days: z.number(), amount: z.number() })
  ),
  fastest: z.array(
    z.object({ userId: z.number(), hours: z.number(), tabs: z.number() })
  ),
});

export type WrapStats = z.infer<typeof statsSchema>;
