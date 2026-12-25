import { Button } from "@repo/ui/components/button";
import MessageScreen from "@/components/telegram/MessageScreen";

interface NotInGroupScreenProps {
  retrying: boolean;
  onRetry: () => void;
}

/** For a person who opens a group they are not in on Telegram. */
const NotInGroupScreen = ({ retrying, onRetry }: NotInGroupScreenProps) => (
  <MessageScreen
    sticker="bananaShrug"
    title="You're not in this group yet"
    description="Join the group on Telegram first, or ask a member to add you from the group's settings in Banana Splitz."
  >
    <Button loading={retrying} onClick={onRetry}>
      Try again
    </Button>
  </MessageScreen>
);

export default NotInGroupScreen;
