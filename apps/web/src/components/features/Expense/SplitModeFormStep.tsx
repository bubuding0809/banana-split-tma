import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { DollarSign, Equal, Pizza } from "lucide-react";
import { useId, useState } from "react";
import {
  OptionCard,
  OptionCardDescription,
  OptionCardGroup,
  OptionCardTitle,
} from "@repo/ui/components/option-card";
import { Section, SectionHeader } from "@repo/ui/components/section";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import { withForm } from "@/hooks";
import { formOpts } from "./AddExpenseForm";
import type { SplitModeType } from "./AddExpenseForm.type";
import SplitEqualConfig from "./SplitEqualConfig";
import SplitExactConfig from "./SplitExactConfig";
import { splitProblem } from "./splitProblem";
import SplitShareConfig from "./SplitShareConfig";

const MODES = [
  { value: "EQUAL", title: "Equal", text: "Split equally", Icon: Equal },
  { value: "SHARES", title: "Shares", text: "Split by shares", Icon: Pizza },
  { value: "EXACT", title: "Exact", text: "Split precisely", Icon: DollarSign },
] as const;

const SPLIT_FIELDS = ["participants", "customSplits"] as const;

const SplitModeFormStep = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    /** The user tried to save, so say what is still missing. */
    showProblem: false,
    submitText: "",
    onSubmit: () => {},
  },
  render: function Render({ form, chatId, showProblem, submitText, onSubmit }) {
    const titleId = useId();
    const values = useStore(form.store, (state) => state.values);
    const { splitMode } = values;
    const [asked, setAsked] = useState<SplitModeType>("EQUAL");
    const [asking, setAsking] = useState(false);

    const changeMode = (mode: SplitModeType) => {
      hapticFeedback.selectionChanged.ifAvailable();
      form.setFieldValue("splitMode", mode);
      for (const field of SPLIT_FIELDS) {
        form.setFieldValue(field, []);
        form.setFieldMeta(field, (prev) => ({
          ...prev,
          isDirty: false,
          isTouched: false,
        }));
      }
    };
    const handleModeChange = (mode: SplitModeType) => {
      // Shares and amounts are always someone's work, also when they come from a
      // saved expense. An equal split starts with everyone.
      const hasWork =
        splitMode === "EQUAL"
          ? form.getFieldMeta("participants")?.isDirty
          : values.participants.length > 0;
      if (!hasWork) return changeMode(mode);
      setAsked(mode);
      setAsking(true);
    };

    const config = {
      form,
      chatId,
      error: showProblem ? splitProblem(values) : null,
    };

    return (
      // Leaves room for the summary bar.
      <div className="pb-20">
        <Section>
          <SectionHeader id={titleId}>Split by?</SectionHeader>
          <OptionCardGroup
            aria-labelledby={titleId}
            value={splitMode}
            onValueChange={(mode) => handleModeChange(mode as SplitModeType)}
          >
            {MODES.map(({ value, title, text, Icon }) => (
              <OptionCard key={value} value={value}>
                <Icon aria-hidden />
                <OptionCardTitle>{title}</OptionCardTitle>
                <OptionCardDescription>{text}</OptionCardDescription>
              </OptionCard>
            ))}
          </OptionCardGroup>
        </Section>
        {splitMode === "EQUAL" && <SplitEqualConfig {...config} />}
        {splitMode === "SHARES" && <SplitShareConfig {...config} />}
        {splitMode === "EXACT" && (
          <SplitExactConfig
            {...config}
            submitText={submitText}
            onSubmit={onSubmit}
          />
        )}
        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          title="Change split mode"
          description="This will reset your current split configuration. Are you sure?"
          action="Yes"
          destructive
          onConfirm={() => changeMode(asked)}
        />
      </div>
    );
  },
});

export default SplitModeFormStep;
