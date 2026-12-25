import { DrawerBody } from "@repo/ui/components/drawer";
import { NEW_THIS_YEAR, type NewFeature } from "@repo/wrapped";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { useLastValue } from "@/hooks/useLastValue";
import FeatureFilm from "./FeatureFilm";

/** What it does, and where it is, in the words of the real screens. */
const FEATURES: Record<NewFeature, { about: string; where?: string }> = {
  "my-page": {
    about: "For what you don't split. Only you can see it.",
    where: "Your own page › Personal",
  },
  categories: {
    about: "Give each expense one, and see what you spend on.",
    where: "Add expense › Category",
  },
  recurring: {
    about: "Set it once. Banana logs it on the day.",
    where: "Add expense › Repeat",
  },
  spending: {
    about: "Pick the expenses, get a chart of your share.",
    where: "Your group › Snapshots",
  },
  friends: {
    about: "What you owe each other, over all your groups.",
    where: "Your own page › Pick a friend",
  },
  "move-debt": {
    about: "Owe each other in two groups? Put it all in one.",
    where: "Your own page › Pick a friend › Pick a group",
  },
  // For who already has it. Others get the drawer that connects it.
  claude: { about: "Tell Claude what you spent, and it's in Banana." },
};

interface FeatureSheetProps {
  feature: NewFeature | null;
  onClose: () => void;
}

/** What a feature does and where it is, without leaving the story. */
const FeatureSheet = ({ feature, onClose }: FeatureSheetProps) => {
  // Keeps showing it while the drawer goes away.
  const shown = useLastValue(feature) ?? "my-page";
  const { about, where } = FEATURES[shown];
  return (
    <TelegramDrawer
      open={feature !== null}
      onOpenChange={(open) => !open && onClose()}
      title={NEW_THIS_YEAR.find(({ id }) => id === shown)?.name}
    >
      <DrawerBody>
        <div className="rounded-card aspect-9/10 mx-4 max-h-[56vh] overflow-hidden bg-[#14a39a]">
          <FeatureFilm key={shown} feature={shown} />
        </div>
        <div className="grid gap-1 px-6 py-5 text-center">
          <p className="text-body text-balance">{about}</p>
          {where && (
            <p className="text-callout text-muted-foreground">{where}</p>
          )}
        </div>
      </DrawerBody>
    </TelegramDrawer>
  );
};

export default FeatureSheet;
