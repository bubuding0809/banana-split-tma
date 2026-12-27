import { type ReactNode, useId, useRef } from "react";
import { Cell } from "@repo/ui/components/cell";
import { Textarea } from "@repo/ui/components/input";
import { Section, SectionContent } from "@repo/ui/components/section";
import type { BananaName } from "@repo/wrapped/Banana";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";
import BananaHeader from "./BananaHeader";

interface DescriptionSectionProps {
  value: string;
  maxLength: number;
  placeholder: string;
  onChange: (description: string) => void;
  error?: string | false;
  /** What is wrong in the other rows. Comes after `error`. */
  otherError?: string | false;
  /** How often the user tried to go on. */
  tries: number;
  /** Each try focuses a wrong description, unless something above it is wrong. */
  problemAbove: boolean;
  /** How Banana looks once there is a description or a category. */
  mood?: BananaName;
  /** What Banana says about the picked category. */
  remark?: { text: string; id: number };
  /** Banana is busy in another section. */
  bananaAway: boolean;
  /** More rows, below the description. */
  children?: ReactNode;
}

/** Banana asks what it was for. More about that can go below. */
const DescriptionSection = ({
  value,
  maxLength,
  placeholder,
  onChange,
  error,
  otherError,
  tries,
  problemAbove,
  mood,
  remark,
  bananaAway,
  children,
}: DescriptionSectionProps) => {
  const errorId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  // One thing at a time.
  const problem = !problemAbove && error;
  useFocusFirstProblem(input, tries, Boolean(problem));

  return (
    <Section>
      <BananaHeader
        // There is one Banana, and it goes to where the first problem is.
        banana={
          bananaAway
            ? null
            : (mood ?? (value.trim() ? "loving-it" : "questioning"))
        }
        remark={remark}
        aside={`${value.length} / ${maxLength}`}
        error={problem || (!problemAbove && otherError)}
        errorId={errorId}
        tries={tries}
      >
        What was this for?
      </BananaHeader>
      <SectionContent>
        <Cell render={<label />}>
          <Textarea
            ref={input}
            rows={2}
            aria-label="Description"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? errorId : undefined}
            placeholder={placeholder}
            maxLength={maxLength}
            value={value}
            onChange={(event) => onChange(event.target.value)}
            // Banana's tag points at it already, so nothing turns red.
            className="aria-invalid:text-inherit aria-invalid:placeholder:text-muted-foreground/80"
          />
        </Cell>
        {children}
      </SectionContent>
    </Section>
  );
};

export default DescriptionSection;
