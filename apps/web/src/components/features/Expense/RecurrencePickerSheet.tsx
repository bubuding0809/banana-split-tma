import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Chip, ChipGroup } from "@repo/ui/components/chip-group";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { FormErrors } from "@/components/form/FormCells";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import {
  type CanonicalFrequency,
  PRESET_LABEL,
  type RecurrencePreset,
  UNIT_SINGULAR,
  type Weekday,
} from "./recurrencePresets";

export interface RecurrenceValue {
  preset: RecurrencePreset;
  customFrequency: CanonicalFrequency;
  customInterval: number;
  weekdays: Weekday[];
  /** `YYYY-MM-DD` */
  endDate?: string;
}

const PRESETS = ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"] as const;
const FREQUENCIES = Object.keys(UNIT_SINGULAR) as CanonicalFrequency[];
const INTERVALS = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: String(index + 1),
}));
const WEEKDAYS: { id: Weekday; name: string; short: string }[] = [
  { id: "SUN", name: "Sunday", short: "S" },
  { id: "MON", name: "Monday", short: "M" },
  { id: "TUE", name: "Tuesday", short: "Tu" },
  { id: "WED", name: "Wednesday", short: "W" },
  { id: "THU", name: "Thursday", short: "Th" },
  { id: "FRI", name: "Friday", short: "F" },
  { id: "SAT", name: "Saturday", short: "S" },
];

const sortDays = (days: readonly string[]) =>
  WEEKDAYS.map(({ id }) => id).filter((id) => days.includes(id));

/** The weekday of the expense, to start from: a Monday expense repeats on Mondays. */
const weekdayOf = (date?: string): Weekday[] => {
  const day = date ? new Date(`${date}T00:00:00`).getDay() : NaN;
  const weekday = WEEKDAYS[day];
  return weekday ? [weekday.id] : [];
};

const tick = () => hapticFeedback.selectionChanged.ifAvailable();

const Tick = () => (
  <CellAction>
    <Check aria-hidden className="text-primary size-[22px]" strokeWidth={2.4} />
    <span className="sr-only">Selected</span>
  </CellAction>
);

const SelectCell = ({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
}) => (
  <Select
    items={items}
    value={value}
    onValueChange={(next) => {
      if (next === null) return;
      tick();
      onChange(next);
    }}
  >
    <Cell render={<SelectTrigger aria-label={label} />}>
      <CellContent>
        <CellTitle>{label}</CellTitle>
      </CellContent>
      <CellAction>
        <SelectValue />
      </CellAction>
    </Cell>
    <SelectContent>
      {items.map((item) => (
        <SelectItem key={item.value} value={item.value}>
          {item.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

interface RecurrencePickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  value: RecurrenceValue;
  onChange: (next: RecurrenceValue) => void;
  /** `YYYY-MM-DD`. Its weekday is the first choice for a weekly schedule. */
  startDate?: string;
}

type Page = "presets" | "weekly" | "custom";
const TITLES: Record<Page, string> = {
  presets: "Repeat",
  weekly: "Weekly",
  custom: "Custom",
};

const RecurrencePickerSheet = ({
  open,
  onOpenChange,
  value,
  onChange,
  startDate,
}: RecurrencePickerSheetProps) => {
  const [page, setPage] = useState<Page>("presets");
  // Weekly only counts once confirmed, so the form behind does not flicker.
  const [days, setDays] = useState<Weekday[]>([]);

  // The pressed row goes away with its page, so focus moves to the new page.
  const body = useRef<HTMLDivElement>(null);
  const shownPage = useRef(page);
  useEffect(() => {
    if (shownPage.current === page) return;
    shownPage.current = page;
    body.current?.focus({ preventScroll: true });
  }, [page]);

  const close = () => onOpenChange(false);
  const choose = (preset: (typeof PRESETS)[number]) => {
    tick();
    if (preset === "WEEKLY") {
      const keep = value.preset === "WEEKLY" && value.weekdays.length > 0;
      setDays(keep ? value.weekdays : weekdayOf(startDate));
      setPage("weekly");
      return;
    }
    onChange({ ...value, preset, weekdays: [] });
    close();
  };
  const openCustom = () => {
    tick();
    if (value.preset !== "CUSTOM")
      onChange({
        ...value,
        preset: "CUSTOM",
        weekdays:
          value.weekdays.length > 0 ? value.weekdays : weekdayOf(startDate),
      });
    setPage("custom");
  };

  const customWeekly = value.customFrequency === "WEEKLY";
  const done =
    page === "weekly"
      ? {
          disabled: days.length === 0,
          onClick: () => {
            tick();
            onChange({ ...value, preset: "WEEKLY", weekdays: days });
            close();
          },
        }
      : {
          disabled: customWeekly && value.weekdays.length === 0,
          onClick: () => {
            tick();
            close();
          },
        };

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(isOpen) => {
        if (!isOpen) setPage("presets");
      }}
      title={TITLES[page]}
    >
      <DrawerBody ref={body}>
        {page === "presets" && (
          <Section>
            <SectionContent>
              {PRESETS.map((preset) => (
                <Cell
                  key={preset}
                  render={
                    <button type="button" onClick={() => choose(preset)} />
                  }
                >
                  <CellContent>
                    <CellTitle>{PRESET_LABEL[preset]}</CellTitle>
                  </CellContent>
                  {value.preset === preset && <Tick />}
                  {preset === "WEEKLY" && <CellChevron />}
                </Cell>
              ))}
              <Cell
                tone="primary"
                render={<button type="button" onClick={openCustom} />}
              >
                <CellContent>
                  <CellTitle>{PRESET_LABEL.CUSTOM}…</CellTitle>
                </CellContent>
                {value.preset === "CUSTOM" && <Tick />}
                <CellChevron />
              </Cell>
            </SectionContent>
          </Section>
        )}
        {page === "weekly" && (
          <Section>
            <SectionHeader>Repeat on</SectionHeader>
            <SectionContent>
              {WEEKDAYS.map(({ id, name }) => (
                <Cell key={id} render={<label />}>
                  <CellContent>
                    <CellTitle>{name}</CellTitle>
                  </CellContent>
                  <CellAction>
                    <Checkbox
                      variant="check"
                      checked={days.includes(id)}
                      onCheckedChange={(checked) => {
                        tick();
                        setDays(
                          sortDays(
                            checked
                              ? [...days, id]
                              : days.filter((day) => day !== id)
                          )
                        );
                      }}
                    />
                  </CellAction>
                </Cell>
              ))}
            </SectionContent>
          </Section>
        )}
        {page === "custom" && (
          <>
            <Section>
              <SectionHeader>Repeat every</SectionHeader>
              <SectionContent>
                <SelectCell
                  label="Interval"
                  value={String(value.customInterval)}
                  onChange={(next) =>
                    onChange({ ...value, customInterval: Number(next) })
                  }
                  items={INTERVALS}
                />
                <SelectCell
                  label="Frequency"
                  value={value.customFrequency}
                  onChange={(next) =>
                    onChange({
                      ...value,
                      customFrequency: next as CanonicalFrequency,
                      weekdays:
                        next === "WEEKLY" && value.weekdays.length === 0
                          ? weekdayOf(startDate)
                          : value.weekdays,
                    })
                  }
                  items={FREQUENCIES.map((frequency) => ({
                    value: frequency,
                    label: `${UNIT_SINGULAR[frequency]}${value.customInterval === 1 ? "" : "s"}`,
                  }))}
                />
              </SectionContent>
            </Section>
            {customWeekly && (
              <Section>
                <SectionHeader>On these days</SectionHeader>
                <SectionContent className="p-2.5">
                  <ChipGroup
                    multiple
                    aria-label="On these days"
                    className="grid grid-cols-7 justify-items-center gap-0"
                    value={value.weekdays}
                    onValueChange={(next) => {
                      tick();
                      onChange({ ...value, weekdays: sortDays(next) });
                    }}
                  >
                    {WEEKDAYS.map(({ id, name, short }) => (
                      <Chip key={id} value={id} aria-label={name} shape="round">
                        {short}
                      </Chip>
                    ))}
                  </ChipGroup>
                </SectionContent>
                <FormErrors
                  list={[
                    value.weekdays.length === 0 && "Pick at least one day",
                  ]}
                />
              </Section>
            )}
          </>
        )}
      </DrawerBody>
      {page !== "presets" && (
        <DrawerFooter className="grid-cols-2">
          <Button variant="secondary" onClick={() => setPage("presets")}>
            « Back
          </Button>
          <Button {...done}>Done</Button>
        </DrawerFooter>
      )}
    </TelegramDrawer>
  );
};

export default RecurrencePickerSheet;
