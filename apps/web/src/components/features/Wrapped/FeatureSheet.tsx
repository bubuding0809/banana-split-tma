import { DrawerBody } from "@repo/ui/components/drawer";
import type { NewFeature } from "@repo/wrapped";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { useLastValue } from "@/hooks/useLastValue";
import FeatureMockup from "./FeatureMockup";
import { FEATURES } from "./featureSteps";

interface FeatureSheetProps {
  feature: NewFeature | null;
  onClose: () => void;
}

/** What a feature does and where it is, without leaving the story. */
const FeatureSheet = ({ feature, onClose }: FeatureSheetProps) => {
  // Keeps showing it while the drawer goes away.
  const shown = useLastValue(feature);
  const { title, about, steps } = FEATURES[shown ?? "my-page"];
  return (
    <TelegramDrawer
      open={feature !== null}
      onOpenChange={(open) => !open && onClose()}
      title={title}
    >
      <DrawerBody>
        <p className="text-body text-balance px-6 pb-4 text-center">{about}</p>
        <div className="flex h-[min(60vh,392px)] flex-col px-4 pb-4">
          <FeatureMockup key={shown} steps={steps} />
        </div>
      </DrawerBody>
    </TelegramDrawer>
  );
};

export default FeatureSheet;
