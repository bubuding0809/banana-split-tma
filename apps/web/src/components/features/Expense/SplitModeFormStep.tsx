import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useStore } from "@tanstack/react-form";
import { useState } from "react";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import { withForm } from "@/hooks";
import { formOpts } from "./AddExpenseForm";
import type { SplitModeType } from "./AddExpenseForm.type";
import SplitEqualConfig from "./SplitEqualConfig";
import SplitExactConfig from "./SplitExactConfig";
import SplitModePicker from "./SplitModePicker";
import { splitProblem } from "./splitProblem";
import SplitShareConfig from "./SplitShareConfig";

const SPLIT_FIELDS = ["participants", "customSplits"] as const;

const SplitModeFormStep = withForm({
  ...formOpts,
  props: {
    chatId: 0,
    /** How often the user tried to save. Then say what is still missing. */
    tries: 0,
    submitText: "",
    onSubmit: () => {},
  },
  render: function Render({ form, chatId, tries, submitText, onSubmit }) {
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

    const config = { form, chatId };

    return (
      // Leaves room for the summary bar.
      <div className="pb-20">
        <SplitModePicker
          value={splitMode}
          onValueChange={handleModeChange}
          error={tries > 0 && splitProblem(values)}
          tries={tries}
        />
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
