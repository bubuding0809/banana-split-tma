import { type ReactNode, useEffect, useId, useRef } from "react";
import {
  ArrowUpIcon,
  CalendarIcon,
  CalendarOffIcon,
  CheckIcon,
  RepeatIcon,
  XIcon,
} from "lucide-react";
import { AmountInput } from "@repo/ui/components/amount-input";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Textarea } from "@repo/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { Separator } from "@repo/ui/components/separator";
import { Steps } from "@repo/ui/components/steps";
import { cn } from "@repo/ui/lib/utils";
import type { Person } from "./data";
import {
  BASE_CURRENCY,
  convert,
  currencyOf,
  digitsOf,
  fitAmount,
  fromKey,
  longDate,
  NO_REPEAT,
  PRESET_LABEL,
  type Recurrence,
  type Schedule,
  scheduleSummary,
  todayKey,
  toSchedule,
} from "./expense-lib";
import { useNav } from "./shell";

const DESCRIPTION_MAX = 60;

export const Face = ({
  person,
  size,
}: {
  person: Pick<Person, "id" | "short">;
  size?: number;
}) => (
  <Avatar size={size}>
    <AvatarFallback seed={person.id}>{person.short}</AvatarFallback>
  </Avatar>
);

export const Tick = () => (
  <>
    <CheckIcon
      aria-hidden
      className="text-primary size-[22px]"
      strokeWidth={2.4}
    />
    <span className="sr-only">Selected</span>
  </>
);

export const EmojiMedia = ({ children }: { children: ReactNode }) => (
  <CellMedia aria-hidden variant="emoji">
    {children}
  </CellMedia>
);

/** Red footnote under a section. Renders nothing without messages. */
export const Errors = ({
  id,
  list,
}: {
  id?: string;
  list: (string | false | null | undefined)[];
}) => {
  const messages = list.filter(Boolean);
  if (messages.length === 0) return null;
  return (
    <SectionFooter id={id} variant="error" className="grid">
      {messages.map((message) => (
        <span key={String(message)}>{message}</span>
      ))}
    </SectionFooter>
  );
};

const ClearButton = ({
  className,
  label,
  onClick,
}: {
  className?: string;
  label: string;
  onClick: () => void;
}) => (
  <Button
    size="icon-sm"
    variant="ghost"
    aria-label={label}
    onClick={(event) => {
      // This button goes away, so keyboard focus moves back to the row.
      if (event.detail === 0)
        event.currentTarget.parentElement
          ?.querySelector<HTMLElement>("input, [data-slot=cell]")
          ?.focus();
      onClick();
    }}
    className={cn(
      "bg-muted text-muted-foreground z-2 size-6 before:-inset-2.5",
      className
    )}
  >
    <XIcon className="size-3.5" strokeWidth={2.6} />
  </Button>
);

/** Moves focus into a new step, so Tab continues from its first control. */
export const StepPage = ({
  steps,
  current,
  children,
}: {
  steps: readonly string[];
  current: number;
  children: ReactNode;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (current > 0) ref.current?.focus({ preventScroll: true });
  }, [current]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="group"
      aria-label={`Step ${current + 1} of ${steps.length}: ${steps[current]}`}
      className="outline-none"
    >
      <Steps className="mx-6 mb-6" steps={steps} current={current} />
      {children}
    </div>
  );
};

/** Shared by the expense and payment forms. */
export const AmountSection = ({
  amount,
  currency,
  onChange,
  onBlur,
  error,
  focusError,
  showConversion,
}: {
  amount: string;
  currency: string;
  onChange: (value: { amount: string; currency: string }) => void;
  onBlur?: () => void;
  error?: string | false | null;
  /** Focuses the input each time this changes to a new non-zero number. */
  focusError: number;
  showConversion?: boolean;
}) => {
  const { open } = useNav();
  const ref = useRef<HTMLInputElement>(null);
  const errorId = useId();
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, [focusError]);
  const converted = convert(amount, currency, BASE_CURRENCY);

  return (
    <Section>
      <SectionHeader>Amount</SectionHeader>
      <SectionContent>
        <Cell
          render={<button type="button" />}
          onClick={() =>
            open("currency-picker", {
              selected: currency,
              featured: [BASE_CURRENCY],
              onPick: (code: string) =>
                onChange({ amount: fitAmount(amount, code), currency: code }),
            })
          }
        >
          <EmojiMedia>{currencyOf(currency).flag}</EmojiMedia>
          <CellContent>
            <CellTitle>{currencyOf(currency).name}</CellTitle>
          </CellContent>
          <CellChevron />
        </Cell>
        <Separator className="mx-4" />
        <AmountInput
          ref={ref}
          aria-label="Amount"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : undefined}
          value={amount}
          currency={currency}
          decimals={digitsOf(currency)}
          onValueChange={(value) => onChange({ amount: value, currency })}
          onBlur={onBlur}
          className={cn()}
        />
        {showConversion && amount && currency !== BASE_CURRENCY && (
          <Cell className="py-1 pr-1">
            <CellContent>
              <CellTitle className="text-muted-foreground tabular-nums">
                ≈ {converted} {BASE_CURRENCY}
              </CellTitle>
            </CellContent>
            <Button
              variant="ghost"
              size="toolbar"
              onClick={() =>
                onChange({ amount: converted, currency: BASE_CURRENCY })
              }
            >
              Apply {BASE_CURRENCY}
              <ArrowUpIcon className="size-[18px]" strokeWidth={2.4} />
            </Button>
          </Cell>
        )}
      </SectionContent>
      <Errors id={errorId} list={[error]} />
    </Section>
  );
};

const DateCell = ({
  icon,
  label,
  value,
  empty,
  min,
  max,
  onChange,
  onClear,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  empty: string;
  min?: string;
  max?: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}) => (
  <Cell>
    <CellMedia>{icon}</CellMedia>
    <CellContent>
      <CellTitle>{label}</CellTitle>
    </CellContent>
    <CellAction>
      <DateInput
        aria-label={label}
        value={value}
        min={min}
        max={max}
        onChange={(event) => onChange(event.target.value)}
      >
        {value ? longDate(fromKey(value)) : empty}
      </DateInput>
      {onClear && <ClearButton label={`Clear ${label}`} onClick={onClear} />}
    </CellAction>
  </Cell>
);

const RepeatIconTile = () => (
  <IconTile color="green">
    <RepeatIcon />
  </IconTile>
);

/** "Every 2 weeks: Mon, Thu". Renders nothing when "Weekly" says it all. */
export const ScheduleSummaryCell = ({
  schedule,
  onClick,
}: {
  schedule: Schedule;
  onClick?: () => void;
}) => {
  const summary = scheduleSummary(schedule);
  if (!summary) return null;
  return (
    <Cell
      render={onClick ? <button type="button" /> : undefined}
      onClick={onClick}
    >
      <CellMedia />
      <CellContent className="text-muted-foreground flex-none">
        {summary.left}
      </CellContent>
      <CellAction className="text-callout min-w-0 flex-1 justify-end text-right">
        {summary.right}
      </CellAction>
    </Cell>
  );
};

export const RepeatCells = ({
  value,
  onChange,
  startDate,
}: {
  value: Recurrence;
  onChange: (value: Recurrence) => void;
  startDate: string;
}) => {
  const { open } = useNav();
  const repeats = value.preset !== "NONE";
  const pick = () =>
    open("recurrence-picker", {
      value,
      date: startDate,
      onPick: (next: Recurrence) =>
        onChange(next.preset === "NONE" ? NO_REPEAT : next),
    });
  return (
    <>
      <Cell render={<button type="button" />} onClick={pick}>
        <CellMedia>
          <RepeatIconTile />
        </CellMedia>
        <CellContent>
          <CellTitle>Repeat</CellTitle>
        </CellContent>
        <CellAction>{PRESET_LABEL[value.preset]}</CellAction>
        <CellChevron />
      </Cell>
      {repeats && (
        <ScheduleSummaryCell schedule={toSchedule(value)} onClick={pick} />
      )}
      {repeats && (
        <DateCell
          icon={
            <IconTile color="orange">
              <CalendarOffIcon />
            </IconTile>
          }
          label="End Date"
          value={value.endDate ?? ""}
          empty="Never"
          min={startDate || undefined}
          onChange={(endDate) =>
            onChange({ ...value, endDate: endDate || undefined })
          }
          onClear={
            value.endDate
              ? () => onChange({ ...value, endDate: undefined })
              : undefined
          }
        />
      )}
    </>
  );
};

/** The same rows, read only. */
export const ScheduleCells = ({
  schedule,
  label,
  endDate,
}: {
  schedule: Schedule;
  label: string;
  endDate?: string;
}) => (
  <>
    <Cell>
      <CellMedia>
        <RepeatIconTile />
      </CellMedia>
      <CellContent>
        <CellTitle>Repeat</CellTitle>
      </CellContent>
      <CellAction>{label}</CellAction>
    </Cell>
    <ScheduleSummaryCell schedule={schedule} />
    <Cell>
      <CellMedia>
        <IconTile color="red">
          <CalendarIcon />
        </IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>End Date</CellTitle>
      </CellContent>
      <CellAction>{endDate ? longDate(fromKey(endDate)) : "Never"}</CellAction>
    </Cell>
  </>
);

export const DetailsSection = ({
  description,
  date,
  onChange,
  placeholder,
  descriptionError,
  otherErrors,
  focusError,
  children,
}: {
  description: string;
  date: string;
  onChange: (value: { description: string } | { date: string }) => void;
  placeholder: string;
  descriptionError?: string | false | null;
  otherErrors: (string | false | null)[];
  /** Focuses the description each time this changes to a non-zero number. */
  focusError: number;
  children?: ReactNode;
}) => {
  const ref = useRef<HTMLTextAreaElement>(null);
  const errorId = useId();
  useEffect(() => {
    if (focusError > 0) ref.current?.focus();
  }, [focusError]);
  return (
    <Section>
      <SectionHeader>
        <span>Details</span>
        <span>
          {description.length} / {DESCRIPTION_MAX} characters
        </span>
      </SectionHeader>
      <SectionContent>
        <Cell render={<label />}>
          <Textarea
            ref={ref}
            rows={2}
            aria-label="Description"
            aria-invalid={Boolean(descriptionError)}
            aria-describedby={descriptionError ? errorId : undefined}
            placeholder={placeholder}
            maxLength={DESCRIPTION_MAX}
            value={description}
            onChange={(event) => onChange({ description: event.target.value })}
          />
        </Cell>
        <DateCell
          icon={
            <IconTile color="red">
              <CalendarIcon />
            </IconTile>
          }
          label="Transaction Date"
          value={date}
          max={todayKey()}
          empty="Select date"
          onChange={(value) => onChange({ date: value })}
        />
        {children}
      </SectionContent>
      <Errors id={errorId} list={[descriptionError, ...otherErrors]} />
    </Section>
  );
};

/** A row that opens a picker, with a clear button once something is picked. */
export const ClearableCell = ({
  tone,
  children,
  onClick,
  onClear,
  clearLabel,
}: {
  tone?: "primary";
  children: ReactNode;
  onClick: () => void;
  onClear?: () => void;
  clearLabel: string;
}) => (
  // A tappable Cell cannot hold a second button, so it is laid over it.
  <div className="relative">
    <Cell
      tone={tone}
      render={<button type="button" />}
      onClick={onClick}
      className={cn(onClear && "pr-[52px]")}
    >
      {children}
    </Cell>
    {onClear && (
      <ClearButton
        label={clearLabel}
        onClick={onClear}
        className="absolute right-4 top-3.5"
      />
    )}
  </div>
);

export const PersonContent = ({
  person,
  children,
}: {
  person: Person;
  children: ReactNode;
}) => (
  <CellContent>
    <CellTitle>@{person.username}</CellTitle>
    <CellDescription className="tabular-nums">{children}</CellDescription>
  </CellContent>
);

export const PersonRadioCell = ({ person }: { person: Person }) => (
  <Cell render={<label />}>
    <CellMedia variant="avatar">
      <Face person={person} />
    </CellMedia>
    <PersonContent person={person}>{person.name}</PersonContent>
    <CellAction>
      <RadioGroupItem value={person.id} />
    </CellAction>
  </Cell>
);

export const PersonRadioSection = ({
  title,
  value,
  onValueChange,
  children,
}: {
  title: string;
  value: string;
  onValueChange: (value: string) => void;
  children: ReactNode;
}) => {
  const titleId = useId();
  return (
    <Section>
      <SectionHeader id={titleId}>{title}</SectionHeader>
      <SectionContent>
        <RadioGroup
          aria-labelledby={titleId}
          value={value}
          onValueChange={(next) => onValueChange(String(next))}
        >
          {children}
        </RadioGroup>
      </SectionContent>
    </Section>
  );
};
