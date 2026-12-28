import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Section, SectionContent } from "@repo/ui/components/section";
import { formatExpenseDate } from "@/utils/date";
import { Half, Halves } from "../Chat/TransactionDetailsParts";
import {
  nextUpcomingOccurrence,
  repeatLabel,
  WEEKDAY_LABEL,
} from "./recurrencePresets";
import type { RecurringTemplate } from "./recurringTemplate";

export type Schedule = Pick<
  RecurringTemplate,
  "frequency" | "interval" | "weekdays" | "anchorDate" | "endDate"
>;

interface ScheduleCardProps {
  schedule: Schedule;
  /** Adds a row that leads to the schedule. */
  onManage?: () => void;
}

/** How often it repeats, when next, and until when. */
const ScheduleCard = ({ schedule, onManage }: ScheduleCardProps) => {
  const { anchorDate, endDate, weekdays } = schedule;
  const next = nextUpcomingOccurrence(anchorDate, schedule);
  const isOver = endDate !== null && next > endDate;
  return (
    <Section className="mb-3">
      <SectionContent>
        <Halves>
          <Half label="Repeats">
            {repeatLabel(schedule)}
            {weekdays.length > 0 && (
              <div className="text-footnote text-muted-foreground font-normal">
                {weekdays.map((day) => WEEKDAY_LABEL[day]).join(", ")}
              </div>
            )}
          </Half>
          <Half label={isOver ? "Ends" : "Next"}>
            {formatExpenseDate(isOver ? endDate : next)}
          </Half>
        </Halves>
        {endDate && !isOver && (
          <Cell>
            <CellContent>
              <CellTitle>Ends</CellTitle>
            </CellContent>
            <CellAction>{formatExpenseDate(endDate)}</CellAction>
          </Cell>
        )}
        {onManage && (
          <Cell
            tone="primary"
            render={<button type="button" onClick={onManage} />}
          >
            <CellContent>
              <CellTitle>Manage schedule</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
        )}
      </SectionContent>
    </Section>
  );
};

export default ScheduleCard;
