import type { BananaTrpcClient } from "../trpc";

// Ported from apps/cli/src/dates.ts.

/** Same fallback the API uses for a group without a timezone. */
const DEFAULT_TIMEZONE = "Asia/Singapore";

const DATE = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

export const DATE_FORMAT = "YYYY-MM-DD, or an ISO 8601 time such as 2026-03-04T10:00:00Z";

interface WallClock {
  /** The time as written, as if it were UTC. */
  time: number;
  isPlainDay: boolean;
  /** Milliseconds ahead of UTC, when the text says so. */
  offset?: number;
}

function readWallClock(value: unknown): WallClock | undefined {
  const match = typeof value === "string" ? DATE.exec(value.trim()) : null;
  if (!match) return undefined;
  const [, year, month, day, hour, minute, second, fraction, zone] = match;
  const time = Date.UTC(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour ?? 0),
    Number(minute ?? 0),
    Number(second ?? 0),
    Math.floor(Number(fraction ?? 0) * 1000),
  );
  // Date.UTC turns 31 February into 3 March, and 25:00 into the next day.
  const written = `${year}-${month}-${day}T${hour ?? "00"}:${minute ?? "00"}:${second ?? "00"}`;
  if (!new Date(time).toISOString().startsWith(written)) return undefined;

  let offset: number | undefined;
  if (zone === "Z") {
    offset = 0;
  } else if (zone) {
    const minutes = Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2));
    offset = (zone.startsWith("-") ? -1 : 1) * minutes * 60_000;
  }
  return { time, isPlainDay: hour === undefined, offset };
}

/** Milliseconds that `timezone` is ahead of UTC at this moment. */
function offsetAt(instant: number, timezone: string): number {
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
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const shown = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return shown - Math.floor(instant / 1000) * 1000;
}

export const isDate = (value: unknown): boolean => readWallClock(value) !== undefined;

/**
 * Reads a date the way the app stores one: a plain day is midnight in the
 * group's timezone, and `endOfDay` makes it the last second of that day. In
 * UTC it would be 8 AM in Singapore, so today would count as the future until
 * then. A time without an offset is in the group's timezone too.
 *
 * `timezone` is only called when the text does not say its own offset.
 */
export async function readDate(
  value: string,
  timezone: () => Promise<string>,
  options: { endOfDay?: boolean } = {},
): Promise<Date> {
  const clock = readWallClock(value);
  if (!clock) throw new Error(`"${value}" is not a date. Use ${DATE_FORMAT}`);
  if (clock.offset !== undefined) return new Date(clock.time - clock.offset);

  const zone = await timezone();
  const local = clock.isPlainDay && options.endOfDay ? clock.time + 86_399_000 : clock.time;
  // The first guess can be on the other side of a clock change.
  const guess = local - offsetAt(local, zone);
  return new Date(local - offsetAt(guess, zone));
}

/** The day of the week in a timezone, e.g. "MON". */
export const weekdayIn = (date: Date, timezone: string): string =>
  new Intl.DateTimeFormat("en-US", { weekday: "short", timeZone: timezone }).format(date).toUpperCase();

/** Looks the group's timezone up once, and only if it is needed. */
export function groupTimezone(trpc: BananaTrpcClient, chatId: number): () => Promise<string> {
  let timezone: Promise<string> | undefined;
  return () =>
    (timezone ??= trpc.chat.getChat.query({ chatId }).then((chat) => chat.timezone?.trim() || DEFAULT_TIMEZONE));
}

/** The date of each row, or an error that names the first bad one. */
export async function readRowDates(
  rows: { date?: string }[],
  timezone: () => Promise<string>,
): Promise<(Date | undefined)[]> {
  const dates: (Date | undefined)[] = [];
  for (const [i, { date }] of rows.entries()) {
    // Exports often write a missing date as null.
    if (date === undefined || date === null) {
      dates.push(undefined);
      continue;
    }
    if (!isDate(date)) throw new Error(`row ${i}: date must be ${DATE_FORMAT}`);
    dates.push(await readDate(date, timezone));
  }
  return dates;
}
