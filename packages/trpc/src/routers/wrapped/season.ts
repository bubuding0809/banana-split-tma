import { ymdInTimezone, wallClockMidnightInTz } from "../aws/utils/tzDate.js";

/** Same fallback as `getMySpendByMonth`, for chats without a timezone. */
export const DEFAULT_TIMEZONE = "Asia/Singapore";

/** The year to look back on: this one in December, otherwise the last one. */
export function wrappedYear(now: Date): number {
  const { year, month } = ymdInTimezone(now, DEFAULT_TIMEZONE);
  return month === 12 ? year : year - 1;
}

/** Whether to advertise it. December and January. */
export function isWrappedSeason(now: Date): boolean {
  const { month } = ymdInTimezone(now, DEFAULT_TIMEZONE);
  return month === 12 || month === 1;
}

/** What to wish people. Christmas until the year is over. */
export const greeting = (now: Date, year: number) =>
  wrappedYear(now) === ymdInTimezone(now, DEFAULT_TIMEZONE).year
    ? `🎄 **Merry Christmas and a happy ${year + 1}!**`
    : `🎉 **Happy ${year + 1}!**`;

/** "New year" only makes sense in January. */
export function isReminderSeason(now: Date): boolean {
  return ymdInTimezone(now, DEFAULT_TIMEZONE).month === 1;
}

/** Starts of the 12 months of `year`, and of the January after it. */
export function monthStarts(year: number, timezone: string): Date[] {
  return Array.from({ length: 13 }, (_, i) =>
    wallClockMidnightInTz(year, i + 1, 1, timezone)
  );
}

/** Month 1 to 12, or null when `date` is not in the year of `starts`. */
export function monthOf(date: Date, starts: Date[]): number | null {
  const next = starts.findIndex((start) => date < start);
  return next <= 0 ? null : next;
}
