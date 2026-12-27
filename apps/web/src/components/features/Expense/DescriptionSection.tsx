import "@repo/wrapped/hand.css";
import { useId, useRef } from "react";
import { Cell } from "@repo/ui/components/cell";
import { Textarea } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import Banana from "@repo/wrapped/Banana";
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
}

/** Banana sits on the edge of the field and asks, where the header would be. */
const DescriptionSection = ({
  value,
  maxLength,
  onChange,
  error,
  tries,
  problemAbove,
}: DescriptionSectionProps) => {
  const errorId = useId();
  const input = useRef<HTMLTextAreaElement>(null);
  useFocusFirstProblem(input, tries, Boolean(error) && !problemAbove);
  const banana = value.trim() ? "loving-it" : "questioning";

  return (
    <Section className="relative">
      <SectionHeader className="items-end pl-[68px]">
        {/* Banana says it in its own hand, and stays when it is answered. */}
        <span className="text-foreground font-[Gaegu,'Comic_Sans_MS',cursive] text-[21px]/6 font-bold">
          What was this for?
        </span>
        <span className="tabular-nums">
          {value.length} / {maxLength}
        </span>
      </SectionHeader>
      {/* Behind the card, so its feet are out of sight. */}
      <Banana
        key={banana}
        name={banana}
        className="pointer-events-none absolute -top-5 left-2.5 size-14"
      />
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
      </SectionContent>
      <FormErrors id={errorId} list={[error]} />
    </Section>
  );
};

export default DescriptionSection;
