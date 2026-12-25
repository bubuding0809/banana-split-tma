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
        <div className="rounded-card mx-4 flex h-[min(56vh,400px)] flex-col bg-[#14a39a] px-4 pb-6 pt-4 text-[#fffdf3]">
          <FeatureMockup key={shown} steps={steps} />
        </div>
        <p className="text-body text-balance px-6 py-4 text-center">{about}</p>
      </DrawerBody>
    </TelegramDrawer>
  );
};

export default FeatureSheet;
