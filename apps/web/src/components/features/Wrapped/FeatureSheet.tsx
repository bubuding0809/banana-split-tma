import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { NEW_THIS_YEAR, type NewFeature } from "@repo/wrapped";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { useLastValue } from "@/hooks/useLastValue";
import { cn } from "@/utils/cn";
import { CLAUDE_PITCH } from "../Settings/ConnectClaudeSheet";
import FeatureFilm from "./FeatureFilm";

/** What it does, and where it is, in the words of the real screens. */
const FEATURES: Record<NewFeature, { about: string; where?: string }> = {
  "my-page": {
    about: "Add what you don't split. Only you can see it.",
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
  claude: {
    about: CLAUDE_PITCH,
    where: "Your own page › Settings › Connected apps",
  },
};

interface FeatureSheetProps {
  feature: NewFeature | null;
  onClose: () => void;
  /** Only for who has not connected it. */
  onConnectClaude?: () => void;
}

/** What a feature does and where it is, without leaving the story. */
const FeatureSheet = ({
  feature,
  onClose,
  onConnectClaude,
}: FeatureSheetProps) => {
  // Keeps showing it while the drawer goes away.
  const shown = useLastValue(feature) ?? "my-page";
  const { about, where } = FEATURES[shown];
  const canConnect = shown === "claude" && onConnectClaude;
  return (
    <TelegramDrawer
      open={feature !== null}
      onOpenChange={(open) => !open && onClose()}
      title={NEW_THIS_YEAR.find(({ id }) => id === shown)?.name}
    >
      <DrawerBody>
        <div
          className={cn(
            "rounded-card aspect-9/10 mx-4 overflow-hidden bg-[#14a39a]",
            // The words have to stay in sight above the button.
            canConnect ? "max-h-[42vh]" : "max-h-[56vh]"
          )}
        >
          <FeatureFilm key={shown} feature={shown} />
        </div>
        <div className="grid gap-1 px-6 py-5 text-center">
          <p className="text-body text-balance">{about}</p>
          {where && (
            <p className="text-callout text-muted-foreground">{where}</p>
          )}
        </div>
      </DrawerBody>
      {canConnect && (
        <DrawerFooter>
          <Button onClick={onConnectClaude}>Connect Claude</Button>
        </DrawerFooter>
      )}
    </TelegramDrawer>
  );
};

export default FeatureSheet;
