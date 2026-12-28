import { format } from "date-fns";
import { sumDecimals, toDecimal } from "@/utils/financial";
import type { RecurrenceValue } from "./RecurrencePickerSheet";
import {
  type CanonicalFrequency,
  nextOccurrenceAfter,
  presetToTemplate,
  type Weekday,
} from "./recurrencePresets";

/** The procedures return `any`, so this says what is in it. */
export interface RecurringTemplate {
  id: string;
  chatId: number;
  payerId: number;
  description: string;
  amount: number;
  currency: string;
  splitMode: "EQUAL" | "PERCENTAGE" | "EXACT" | "SHARES";
  participantIds: number[];
  /** One for each person: money, a percentage, or a number of shares. */
  customSplits?: { userId: number; amount: number }[] | null;
  categoryId: string | null;
  frequency: CanonicalFrequency;
  interval: number;
  weekdays: Weekday[];
  /** The first date. */
  anchorDate: Date;
  endDate: Date | null;
}

export type RawTemplate = Omit<
  RecurringTemplate,
  | "chatId"
  | "payerId"
  | "amount"
  | "participantIds"
  | "customSplits"
  | "anchorDate"
  | "endDate"
> & {
  // Telegram ids arrive as bigint, which breaks query keys.
  chatId: number | bigint;
  payerId: number | bigint;
  participantIds: (number | bigint)[];
  customSplits?: { userId: number | string; amount: number }[] | null;
  amount: number | string;
  anchorDate: Date | string;
  endDate: Date | string | null;
};

export const toRecurringTemplate = (raw: RawTemplate): RecurringTemplate => ({
  ...raw,
  chatId: Number(raw.chatId),
  payerId: Number(raw.payerId),
  participantIds: raw.participantIds.map(Number),
  customSplits: raw.customSplits?.map(({ userId, amount }) => ({
    userId: Number(userId),
    amount: Number(amount),
  })),
  amount: Number(raw.amount),
  anchorDate: new Date(raw.anchorDate),
  endDate: raw.endDate ? new Date(raw.endDate) : null,
});

/** What each person pays every time, or null when that is not known. */
export const amountsEachTime = ({
  amount,
  splitMode,
  participantIds,
  customSplits,
}: RecurringTemplate): Map<number, number> | null => {
  const parts =
    splitMode === "EQUAL"
      ? participantIds.map((userId) => ({ userId, amount: 1 }))
      : (customSplits ?? []);
  const known = new Set(parts.map(({ userId }) => userId));
  if (!participantIds.every((id) => known.has(id))) return null;
  if (splitMode === "EXACT")
    return new Map(parts.map((part) => [part.userId, part.amount]));

  const whole =
    splitMode === "PERCENTAGE"
      ? toDecimal(100)
      : sumDecimals(parts.map((part) => part.amount));
  if (whole.lessThanOrEqualTo(0)) return null;
  return new Map(
    parts.map((part) => [
      part.userId,
      toDecimal(part.amount).dividedBy(whole).times(amount).toNumber(),
    ])
  );
};

export const toRecurrenceValue = ({
  frequency,
  interval,
  weekdays,
  endDate,
}: RecurringTemplate): RecurrenceValue => ({
  preset: interval === 1 ? frequency : "CUSTOM",
  customFrequency: frequency,
  customInterval: interval,
  weekdays,
  endDate: endDate ? format(endDate, "yyyy-MM-dd") : undefined,
});

/** The last day still counts, and AWS stops before the end date. */
const endOfDay = (date: string) => new Date(`${date}T23:59:59`);

/** Why a changed schedule cannot be saved, or null when it can. */
export const recurrenceProblem = (
  value: RecurrenceValue,
  anchorDate: Date
): string | null => {
  const { preset, endDate } = value;
  if (preset === "NONE") return null;
  const schedule = presetToTemplate({ ...value, preset, endDate: undefined });
  if (schedule.frequency === "WEEKLY" && schedule.weekdays.length === 0)
    return "Pick at least one day";
  if (!endDate) return null;
  // Without a date left to fire on, AWS rejects the schedule.
  const next = nextOccurrenceAfter(anchorDate, schedule);
  return endOfDay(endDate) < next
    ? `End date must be on or after ${format(next, "d MMM yyyy")} (the next occurrence)`
    : null;
};

/** Only what is different from the saved schedule, or null when nothing is. */
export const recurrenceChanges = (
  template: RecurringTemplate,
  value: RecurrenceValue
) => {
  const { preset } = value;
  if (preset === "NONE") return null;
  const saved = toRecurrenceValue(template);
  const next = presetToTemplate({ ...value, preset, endDate: undefined });
  const daysKey = (days: Weekday[]) => [...days].sort().join();

  const changes = {
    ...(next.frequency !== template.frequency && {
      frequency: next.frequency,
    }),
    ...(next.interval !== template.interval && { interval: next.interval }),
    ...(daysKey(next.weekdays) !== daysKey(template.weekdays) && {
      weekdays: next.weekdays,
    }),
    ...(value.endDate !== saved.endDate && {
      endDate: value.endDate ? endOfDay(value.endDate) : null,
    }),
  };
  return Object.keys(changes).length > 0 ? changes : null;
};
