import { Decimal } from "decimal.js";

/** Same fallback the API uses for a group without a timezone. */
const DEFAULT_TIMEZONE = "Asia/Singapore";

export const timezoneOf = (chat: { timezone?: string | null }): string =>
  chat.timezone?.trim() || DEFAULT_TIMEZONE;

export const money = (amount: Decimal.Value, currency: string): string => {
  const value = new Decimal(amount);
  return `${value.toFixed(value.isInteger() ? 0 : 2)} ${currency}`;
};

interface Person {
  id: number;
  firstName: string | null;
  lastName?: string | null;
}

export const fullName = (person: Omit<Person, "id">): string =>
  [person.firstName, person.lastName].filter(Boolean).join(" ");

/** Labels people as "Name (ID)", so the reader has both. */
export const nameLookup = (members: Person[]) => {
  const names = new Map(members.map((m) => [m.id, fullName(m)]));
  return (id: number | string | bigint): string => {
    const name = names.get(Number(id));
    return name ? `${name} (${id})` : `User ${id}`;
  };
};

/** Milliseconds that `timezone` is ahead of UTC at this moment. */
const offsetAt = (instant: number, timezone: string): number => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    hourCycle: "h23",
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
  }).formatToParts(instant);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value);
  return (
    Date.UTC(
      get("year"),
      get("month") - 1,
      get("day"),
      get("hour"),
      get("minute"),
      get("second")
    ) - instant
  );
};

/**
 * Reads a date the way the app stores one: a plain day is midnight in the
 * group's timezone. Midnight in UTC would show as the day before to anyone
 * west of London, and count as the future for part of the day in Asia.
 */
export const parseDate = (
  value: string,
  timezone: string,
  options: { endOfDay?: boolean } = {}
): Date => {
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (day) {
    const utc = Date.UTC(Number(day[1]), Number(day[2]) - 1, Number(day[3]));
    if (new Date(utc).toISOString().startsWith(value)) {
      const wallClock = options.endOfDay ? utc + 86_399_000 : utc;
      return new Date(wallClock - offsetAt(wallClock, timezone));
    }
  } else if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(value)) {
    const instant = new Date(value);
    if (!Number.isNaN(instant.getTime())) return instant;
  }
  throw new Error(
    `'${value}' is not a valid date. Use YYYY-MM-DD, or a full ISO 8601 time with an offset.`
  );
};

export const formatDate = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

/** Newest first, one page of it, and a line that says what was left out. */
export const newestPage = <T extends { date: Date }>(
  rows: T[],
  { limit, offset }: { limit: number; offset: number }
): { rows: T[]; heading: string } => {
  const page = [...rows]
    .sort((a, b) => b.date.getTime() - a.date.getTime())
    .slice(offset, offset + limit);
  const end = offset + page.length;
  const more = end < rows.length ? ` Use offset ${end} for older ones.` : "";
  return {
    rows: page,
    heading:
      page.length === rows.length
        ? `${rows.length}`
        : page.length === 0
          ? `none after offset ${offset}, ${rows.length} in total`
          : `${offset + 1}-${end} of ${rows.length}.${more}`,
  };
};
