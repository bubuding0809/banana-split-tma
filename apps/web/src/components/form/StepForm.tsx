import { hapticFeedback } from "@telegram-apps/sdk-react";
import { type ReactNode, useEffect, useRef } from "react";
import { Steps } from "@repo/ui/components/steps";
import { scrollToTop } from "@repo/ui/telegram";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { useBottomButton } from "@/hooks/useBottomButton";

interface StepFormProps {
  steps: readonly string[];
  /** Zero-based. */
  current: number;
  /** Text of the last step's button. */
  submitText: string;
  submitting: boolean;
  /** Checks the step, then goes to the next one or saves. */
  onNext: () => void;
  /** Goes to the previous step, or leaves the form from the first one. */
  onBack: () => void;
  children: ReactNode;
}

/** A form in steps, driven by Telegram's own Back, main and secondary buttons. */
const StepForm = ({
  steps,
  current,
  submitText,
  submitting,
  onNext,
  onBack,
  children,
}: StepFormProps) => {
  const isLast = current === steps.length - 1;
  const goBack = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    onBack();
  };

  useBackButton(goBack);
  useBottomButton("main", {
    text: isLast ? submitText : "Next »",
    variant: isLast ? "success" : "default",
    loading: submitting,
    onClick: onNext,
  });
  useBottomButton("secondary", {
    text: "« Back",
    visible: current > 0 && !submitting,
    onClick: goBack,
  });

  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(current);
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    scrollToTop(ref.current);
    // The pressed control is gone, so continue from the top of the new step.
    if (current > 0) ref.current?.focus({ preventScroll: true });
  }, [current]);

  return (
    <TelegramScreen>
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
    </TelegramScreen>
  );
};

export default StepForm;
