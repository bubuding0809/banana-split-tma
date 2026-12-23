import { Calendar, Repeat } from "lucide-react";
import { InfoCell } from "@/components/features/Chat/TransactionDetailsParts";
import { formatExpenseDate } from "@/utils/date";
import {
  type CanonicalFrequency,
  PRESET_LABEL,
  splitRecurrenceSummary,
  type Weekday,
} from "./recurrencePresets";

export interface Schedule {
  frequency: CanonicalFrequency;
  interval: number;
  weekdays: Weekday[];
  endDate: Date | string | null;
}

export const scheduleLabel = ({ frequency, interval }: Schedule) =>
  interval === 1 ? PRESET_LABEL[frequency] : "Custom";

/** Read-only rows: how often it repeats, and until when. */
const ScheduleCells = ({ schedule }: { schedule: Schedule }) => {
  const summary = splitRecurrenceSummary(schedule);
  return (
    <>
      <InfoCell
        icon={<Repeat strokeWidth={1.8} />}
        title="Repeat"
        value={scheduleLabel(schedule)}
      />
      {summary && (
        <InfoCell
          icon={null}
          title={summary.left}
          value={summary.right}
          muted
        />
      )}
      <InfoCell
        icon={<Calendar strokeWidth={1.8} />}
        title="End Date"
        value={
          schedule.endDate
            ? formatExpenseDate(new Date(schedule.endDate))
            : "Never"
        }
      />
    </>
  );
};

export default ScheduleCells;
