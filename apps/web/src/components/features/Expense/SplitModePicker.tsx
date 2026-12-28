import { useEffect, useId } from "react";
import {
  OptionCard,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import { Section, SectionContent } from "@repo/ui/components/section";
import { type BananaName, preloadBanana } from "@repo/wrapped/Banana";
import BananaHeader from "@/components/form/BananaHeader";
import type { SplitModeType } from "./AddExpenseForm.type";
import SplitPicture from "./SplitPicture";

const MODES: {
  value: SplitModeType;
  title: string;
  banana: BananaName;
}[] = [
  {
    value: "EQUAL",
    title: "Equal",
    // The one we like best.
    banana: "loving-it",
  },
  {
    value: "SHARES",
    title: "Shares",
    // For when you pay for your sweetheart too.
    banana: "strawberry-kiss",
  },
  {
    value: "EXACT",
    title: "Exact",
    // To the cent, among friends? Banana shows its dark side.
    banana: "evil-eggplant",
  },
];

interface SplitModePickerProps {
  value: SplitModeType;
  onValueChange: (mode: SplitModeType) => void;
  /** What is still missing in the split. */
  error?: string | false | null;
  tries: number;
}

/** Each way to split, with a picture of what it does to the bill. */
const SplitModePicker = ({
  value,
  onValueChange,
  error,
  tries,
}: SplitModePickerProps) => {
  const titleId = useId();
  // So that each one is there as soon as its option is picked.
  useEffect(() => MODES.forEach(({ banana }) => preloadBanana(banana)), []);
  const picked = MODES.findIndex((mode) => mode.value === value);

  return (
    <Section>
      <BananaHeader
        id={titleId}
        banana={MODES[picked]?.banana ?? "loving-it"}
        error={error}
        tries={tries}
      >
        How do we split it?
      </BananaHeader>
      <SectionContent className="p-1.5">
        <OptionCardGroup
          aria-labelledby={titleId}
          value={value}
          onValueChange={(mode) => onValueChange(mode as SplitModeType)}
          className="relative isolate gap-0"
        >
          {/* Slides to the picked one. */}
          <span
            aria-hidden
            className="bg-primary/10 ring-primary ease-press -z-1 absolute inset-y-0 left-0 w-1/3 rounded-[20px] ring-2 ring-inset transition-transform duration-300 motion-reduce:transition-none"
            style={{ transform: `translateX(${picked * 100}%)` }}
          />
          {MODES.map(({ value: mode, title }) => (
            <OptionCard
              key={mode}
              value={mode}
              className="data-checked:ring-transparent group items-center rounded-[20px] bg-transparent px-1 pb-2.5 pt-2 transition-transform active:scale-[0.97] [&>svg]:size-14"
            >
              <SplitPicture mode={mode} opens="when-checked" />
              <OptionCardTitle className="group-data-checked:text-primary mt-0.5">
                {title}
              </OptionCardTitle>
            </OptionCard>
          ))}
        </OptionCardGroup>
      </SectionContent>
    </Section>
  );
};

export default SplitModePicker;
