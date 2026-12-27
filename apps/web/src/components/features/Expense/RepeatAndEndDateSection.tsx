import { hapticFeedback } from "@telegram-apps/sdk-react";
import { CalendarOff, Repeat } from "lucide-react";
import { useRef, useState } from "react";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { DateCell } from "@/components/form/FormCells";
import RecurrencePickerSheet, {
  type RecurrenceValue,
} from "./RecurrencePickerSheet";
import {
  PRESET_LABEL,
  presetToTemplate,
  splitRecurrenceSummary,
} from "./recurrencePresets";

const NO_REPEAT: RecurrenceValue = {
  preset: "NONE",
  customFrequency: "WEEKLY",
  customInterval: 1,
  weekdays: [],
  endDate: undefined,
};

interface RepeatAndEndDateSectionProps {
  /** The form keeps only `preset` while an expense does not repeat. */
  value: RecurrenceValue | { preset: "NONE" };
  onChange: (next: RecurrenceValue) => void;
  /** The first date, `YYYY-MM-DD`. The end date cannot be before it. */
  startDate?: string;
  /** It did not repeat, and now it does. After the picker is closed. */
  onTurnedOn?: () => void;
}

/** Rows for a `SectionContent`: how often to repeat, and until when. */
const RepeatAndEndDateSection = ({
  value,
  onChange,
  startDate,
  onTurnedOn,
}: RepeatAndEndDateSectionProps) => {
  const [picking, setPicking] = useState(false);
  const wasOff = useRef(false);
  // Some choices close the picker at once, before they are rendered.
  const picked = useRef<RecurrenceValue["preset"]>("NONE");
  const recurrence: RecurrenceValue = { ...NO_REPEAT, ...value };
  const { preset, endDate } = recurrence;
  const summary =
    preset === "NONE"
      ? null
      : splitRecurrenceSummary(
          presetToTemplate({ ...recurrence, preset, endDate: undefined })
        );

  const openPicker = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    wasOff.current = preset === "NONE";
    picked.current = preset;
    setPicking(true);
  };

  return (
    <>
      <Cell render={<button type="button" onClick={openPicker} />}>
        <CellMedia>
          <IconTile color="green">
            <Repeat />
          </IconTile>
        </CellMedia>
        <CellContent>
          <CellTitle>Repeat</CellTitle>
        </CellContent>
        <CellAction>{PRESET_LABEL[preset]}</CellAction>
        <CellChevron />
      </Cell>
      {summary && (
        <Cell render={<button type="button" onClick={openPicker} />}>
          <CellMedia />
          <CellContent className="text-muted-foreground flex-none">
            {summary.left}
          </CellContent>
          <CellAction className="text-callout min-w-0 flex-1 justify-end text-right">
            {summary.right}
          </CellAction>
        </Cell>
      )}
      {preset !== "NONE" && (
        <DateCell
          icon={
            <IconTile color="orange">
              <CalendarOff />
            </IconTile>
          }
          label="End Date"
          value={endDate ?? ""}
          empty="Never"
          min={startDate || undefined}
          onChange={(next) =>
            onChange({ ...recurrence, endDate: next || undefined })
          }
          onClear={
            endDate
              ? () => onChange({ ...recurrence, endDate: undefined })
              : undefined
          }
        />
      )}
      <RecurrencePickerSheet
        open={picking}
        onOpenChange={(open) => {
          setPicking(open);
          if (!open && wasOff.current && picked.current !== "NONE")
            onTurnedOn?.();
        }}
        startDate={startDate}
        value={recurrence}
        onChange={(next) => {
          picked.current = next.preset;
          onChange(next.preset === "NONE" ? NO_REPEAT : next);
        }}
      />
    </>
  );
};

export default RepeatAndEndDateSection;
