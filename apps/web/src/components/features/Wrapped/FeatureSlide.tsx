import { linkOptions, useNavigate } from "@tanstack/react-router";
import { hapticFeedback, initData, useSignal } from "@telegram-apps/sdk-react";
import { ActionSlide, actionTexts, type Wrapped } from "@repo/wrapped";
import FeatureMockup from "./FeatureMockup";
import { type Feature, FEATURE_STEPS } from "./featureSteps";

interface FeatureSlideProps {
  data: Wrapped;
  feature: Feature;
  /** Where to try it, if it needs a chat. */
  chatId: number;
}

/** One new feature: where it is, and a button that goes there. */
const FeatureSlide = ({ data, feature, chatId }: FeatureSlideProps) => {
  const navigate = useNavigate();
  const userId = useSignal(initData.user)?.id ?? chatId;
  const { cta, ...texts } = actionTexts(data).features[feature];

  const chat = { chatId: String(chatId) };
  const targets = {
    recurring: linkOptions({ to: "/chat/$chatId/add-expense", params: chat }),
    move: linkOptions({ to: "/chat", search: { selectedTab: "groups" } }),
    category: linkOptions({
      to: "/chat/$chatId/settings/categories",
      params: chat,
    }),
    claude: linkOptions({
      to: "/chat/$chatId/settings/apps",
      params: { chatId: String(userId) },
      search: { guide: "claude" },
    }),
  };

  return (
    <ActionSlide {...texts}>
      <FeatureMockup steps={FEATURE_STEPS[feature]} />
      <button
        type="button"
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          void navigate(targets[feature]);
        }}
        className="text-body mt-4 min-h-12 w-full rounded-full bg-[#1c1606] font-semibold text-[#ffe135] active:opacity-80"
      >
        {cta}
      </button>
    </ActionSlide>
  );
};

export default FeatureSlide;
