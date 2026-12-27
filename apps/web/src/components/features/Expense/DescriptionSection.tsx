import { type ReactNode, useId, useRef } from "react";
import { Cell } from "@repo/ui/components/cell";
import { Textarea } from "@repo/ui/components/input";
import { Section, SectionContent } from "@repo/ui/components/section";
import BananaHeader from "@/components/form/BananaHeader";
import { FormErrors } from "@/components/form/FormCells";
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
  children,
}: DescriptionSectionProps) => {
  const errorId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  useFocusFirstProblem(input, tries, Boolean(error) && !problemAbove);

  return (
    <Section>
      <BananaHeader
        banana={value.trim() ? "loving-it" : "questioning"}
        aside={`${value.length} / ${maxLength}`}
      >
        What was this for?
      </BananaHeader>
      <SectionContent>
        <Cell render={<label />}>
          <Textarea
            ref={input}
            rows={2}
            aria-label="Description"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            placeholder="e.g. Supper at Paradise Biryani"
            maxLength={maxLength}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </Cell>
        {children}
      </SectionContent>
      <FormErrors id={errorId} list={[error]} />
    </Section>
  );
};

export default DescriptionSection;
