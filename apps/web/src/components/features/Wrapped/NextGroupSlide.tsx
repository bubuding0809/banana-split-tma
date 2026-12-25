import { hapticFeedback, openTelegramLink } from "@telegram-apps/sdk-react";
import { ActionSlide, actionTexts, type Wrapped } from "@repo/wrapped";

const NextGroupSlide = ({ data }: { data: Wrapped }) => (
  <ActionSlide {...actionTexts(data).nextGroup}>
    <button
      type="button"
      onClick={() => {
        hapticFeedback.impactOccurred.ifAvailable("light");
        openTelegramLink(
          `${import.meta.env.VITE_TELEGRAM_BOT_DEEP_LINK}?startgroup=true`
        );
      }}
      className="text-body mt-6 min-h-12 w-full rounded-full bg-[#1c1606] font-semibold text-[#ffe135] active:opacity-80"
    >
      Add Banana to a group
    </button>
  </ActionSlide>
);

export default NextGroupSlide;
