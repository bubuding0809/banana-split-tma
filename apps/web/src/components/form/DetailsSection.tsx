import { Calendar } from "lucide-react";
import { type ReactNode, useId, useRef } from "react";
import { Cell } from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { Textarea } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import { formatDateKey } from "@/utils/date";
import { DateCell, FormErrors } from "./FormCells";

interface DetailsSectionProps {
  description: string;
  maxLength: number;
  placeholder: string;
  onDescriptionChange: (description: string) => void;
  /** `YYYY-MM-DD` */
  date: string;
  onDateChange: (date: string) => void;
  descriptionError?: string | false;
  otherErrors?: (string | false | undefined)[];
  /** How often the user tried to go on. */
  tries: number;
  /** Each try focuses a wrong description, unless something above it is wrong. */
  problemAbove: boolean;
  /** More rows, below the date. */
  children?: ReactNode;
}

/** The description and the date, shared by the expense and payment forms. */
const DetailsSection = ({
  description,
  maxLength,
  placeholder,
  onDescriptionChange,
  date,
  onDateChange,
  descriptionError,
  otherErrors = [],
  tries,
  problemAbove,
  children,
}: DetailsSectionProps) => {
  const errorId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  useFocusFirstProblem(
    input,
    tries,
    Boolean(descriptionError) && !problemAbove
  );

  return (
    <Section>
      <SectionHeader>
        <span>Details</span>
        <span className="tabular-nums">
          {description.length} / {maxLength} characters
        </span>
      </SectionHeader>
      <SectionContent>
        <Cell render={<label />}>
          <Textarea
            ref={input}
            rows={2}
            aria-label="Description"
            aria-invalid={Boolean(descriptionError)}
            aria-describedby={descriptionError ? errorId : undefined}
            placeholder={placeholder}
            maxLength={maxLength}
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
          />
        </Cell>
        <DateCell
          icon={
            <IconTile color="red">
              <Calendar />
            </IconTile>
          }
          label="Transaction Date"
          value={date}
          max={formatDateKey(new Date())}
          empty="Select date"
          onChange={onDateChange}
        />
        {children}
      </SectionContent>
      <FormErrors id={errorId} list={[descriptionError, ...otherErrors]} />
    </Section>
  );
};

export default DetailsSection;
