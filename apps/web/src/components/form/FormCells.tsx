import { hapticFeedback } from "@telegram-apps/sdk-react";
import { X } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DateInput } from "@repo/ui/components/date-input";
import { SectionFooter } from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import { formatExpenseDate } from "@/utils/date";

type FormError = string | false | null | undefined;

/** Red text under a section. Renders nothing without messages. */
export const FormErrors = ({
  id,
  list,
}: {
  id?: string;
  list: FormError[];
}) => {
  const messages = [...new Set(list.filter(Boolean))];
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
      hapticFeedback.selectionChanged.ifAvailable();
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
    <X className="size-3.5" strokeWidth={2.6} />
  </Button>
);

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
      render={<button type="button" onClick={onClick} />}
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

/** Opens the system date picker. Dates are `YYYY-MM-DD`. */
export const DateCell = ({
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
  <Cell className="android:[--row-value:var(--section-label)]">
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
        onChange={(event) => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          onChange(event.target.value);
        }}
      >
        {value ? formatExpenseDate(new Date(`${value}T00:00:00`)) : empty}
      </DateInput>
      {onClear && <ClearButton label={`Clear ${label}`} onClick={onClear} />}
    </CellAction>
  </Cell>
);
