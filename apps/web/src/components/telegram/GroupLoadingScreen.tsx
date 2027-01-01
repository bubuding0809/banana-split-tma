import { catchEarlyTap } from "@/firstPaint/earlyTap";
import { groupOutline } from "@/firstPaint/groupOutline";
import useIsMobile from "@/hooks/useIsMobile";
import TelegramScreen from "./TelegramScreen";

/** Takes over the outline that index.html shows while the app starts. */
const GroupLoadingScreen = () => {
  const isMobile = useIsMobile();
  return (
    <TelegramScreen keepScroll className="py-0">
      <p role="status" className="sr-only">
        Preparing bananas
      </p>
      <div
        className="contents"
        onClick={(event) => catchEarlyTap(event.target)}
        dangerouslySetInnerHTML={{ __html: groupOutline(isMobile) }}
      />
    </TelegramScreen>
  );
};

export default GroupLoadingScreen;
