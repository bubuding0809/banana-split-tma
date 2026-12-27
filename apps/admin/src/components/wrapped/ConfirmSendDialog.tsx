import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { personName, willMessage, type Person } from "./status";

/** On a phone the ticks are out of sight, so it says who. */
const NAMED = 5;

type Props = {
  people: Person[];
  /** Sends the message to one who has it already. */
  again: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmSendDialog({
  people,
  again,
  onConfirm,
  onClose,
}: Props) {
  const messages = again ? people.length : people.filter(willMessage).length;
  const bannerOnly = people.length - messages;
  const [first] = people;

  return (
    <Dialog open={!!first} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {people.length === 1 && first
              ? `Send to ${personName(first)}?`
              : `Send to ${people.length} people?`}
          </DialogTitle>
          <DialogDescription>
            {messages > 0 &&
              `The bot messages ${messages === 1 ? "1 person" : `${messages} people`} now. `}
            {bannerOnly > 0 &&
              `${bannerOnly} never started the bot and only ${bannerOnly === 1 ? "gets" : "get"} the banner in the app. `}
            Their Wrapped opens for them from this moment.
          </DialogDescription>
        </DialogHeader>
        {people.length > 1 && (
          <p className="bg-muted rounded-md p-3 text-sm">
            {people.slice(0, NAMED).map(personName).join(", ")}
            {people.length > NAMED && ` and ${people.length - NAMED} more`}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>{again ? "Send again" : "Send"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
