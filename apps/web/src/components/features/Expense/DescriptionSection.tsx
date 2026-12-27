import { type ReactNode, useId, useRef } from "react";
import { Cell } from "@repo/ui/components/cell";
import { Textarea } from "@repo/ui/components/input";
import { Section, SectionContent } from "@repo/ui/components/section";
import BananaHeader from "@/components/form/BananaHeader";
import { useFocusFirstProblem } from "@/hooks/useFocusFirstProblem";

interface DescriptionSectionProps {
  value: string;
  maxLength: number;
  onChange: (description: string) => void;
  error?: string | false;
  /** How often the user tried to go on. */
  tries: number;
  /** Each try focuses a wrong description, unless something above it is wrong. */
  problemAbove: boolean;
  /** Banana is busy with a problem in another section. */
  bananaAway: boolean;
  /** More rows, below the description. */
  children?: ReactNode;
}

/** Banana asks what it was for. More about that can go below. */
const DescriptionSection = ({
  value,
  maxLength,
  onChange,
  error,
  tries,
  problemAbove,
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
        banana={bananaAway ? null : value.trim() ? "loving-it" : "questioning"}
        aside={`${value.length} / ${maxLength}`}
        error={problem}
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
            placeholder="e.g. Supper at Paradise Biryani"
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
