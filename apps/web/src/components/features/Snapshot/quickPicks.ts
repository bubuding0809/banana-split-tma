import { format, startOfDay, subDays } from "date-fns";
import { formatMonthKey, formatSnapshotDateRange } from "@/utils/date";

interface PickableExpense {
  id: string;
  date: Date | string;
}

export interface QuickPick {
  key: string;
  label: string;
  /** For the name of the snapshot, when the dates do not say it better. */
  title?: string;
  ids: string[];
}

const MONTHS = 3;

/**
 * Groups of expenses that someone would likely want, so nobody has to tick
 * them one by one. Leaves out the ones that are empty, or the same as all.
 */
export const quickPicks = (
  expenses: PickableExpense[],
  inOtherSnapshots: ReadonlySet<string>,
  now: Date
): QuickPick[] => {
  const weekAgo = startOfDay(subDays(now, 6));
  const idsOf = (match: (expense: PickableExpense) => boolean) =>
    expenses.filter(match).map(({ id }) => id);
  const monthOf = ({ date }: PickableExpense) =>
    format(new Date(date), "yyyy-MM");
  const months = [...new Set(expenses.map(monthOf))].sort().reverse();

  const picks: QuickPick[] = [
    {
      key: "fresh",
      label: "Not in a snapshot yet",
      ids: inOtherSnapshots.size
        ? idsOf(({ id }) => !inOtherSnapshots.has(id))
        : [],
    },
    {
      key: "week",
      label: "Last 7 days",
      ids: idsOf(({ date }) => new Date(date) >= weekAgo),
    },
    ...months.slice(0, MONTHS).map((month) => ({
      key: month,
      label: format(new Date(`${month}-01T00:00:00`), "MMMM"),
      title: formatMonthKey(month),
      ids: idsOf((expense) => monthOf(expense) === month),
    })),
  ];
  return [
    ...picks.filter(({ ids }) => ids.length && ids.length < expenses.length),
    { key: "all", label: "Everything", ids: idsOf(() => true) },
  ];
};

/** The pick that is exactly what is ticked now. */
export const matchPick = (picks: QuickPick[], picked: ReadonlySet<string>) =>
  picks.find(
    ({ ids }) => ids.length === picked.size && ids.every((id) => picked.has(id))
  );

/** What a snapshot is called when nobody types a name. */
export const suggestTitle = (
  expenses: PickableExpense[],
  picked: ReadonlySet<string>,
  pick?: QuickPick
) => {
  if (pick?.title) return pick.title;
  const times = expenses
    .filter(({ id }) => picked.has(id))
    .map(({ date }) => new Date(date).getTime());
  return times.length
    ? formatSnapshotDateRange(
        new Date(Math.min(...times)),
        new Date(Math.max(...times))
      )
    : undefined;
};
