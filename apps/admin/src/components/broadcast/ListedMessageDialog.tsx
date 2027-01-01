import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { personName, type Person } from "../wrapped/status";

/** As many as the server takes in one request. */
const BATCH = 50;

interface Props {
  title: string;
  /** Who is on the list. Missing while it loads. */
  summary?: string;
  error?: string;
  text?: string;
  button?: string;
  people?: Pick<Person, "userId" | "firstName" | "lastName" | "message">[];
  isFetching: boolean;
  /** Why it cannot be sent now. */
  closed?: string;
  /** One person can get it again, to try it out. */
  canRepeat?: boolean;
  send: (
    userIds: bigint[],
    again: boolean
  ) => Promise<{ sent: number; failed: number; skipped: number }>;
  refetch: () => Promise<unknown>;
  onClose: () => void;
}

/** Shows who a fixed message would go to. Nobody is ticked at first. */
export function ListedMessageDialog({
  title,
  summary,
  error,
  text,
  button,
  people = [],
  isFetching,
  closed,
  canRepeat = false,
  send: sendBatch,
  refetch,
  onClose,
}: Props) {
  const [selected, setSelected] = useState<ReadonlySet<bigint>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<number>();

  const waiting = people.filter(({ message }) => message !== "sent");
  const ticked = people.filter(({ userId }) => selected.has(userId));
  const again = ticked.length === 1 && ticked[0].message === "sent";
  // Who has it already is skipped, except when it is only them.
  const chosen = again
    ? ticked
    : ticked.filter(({ message }) => message !== "sent");
  const sending = done !== undefined;
  const locked = sending || confirming;

  const toggle = (userId: bigint, on: boolean) => {
    const next = new Set(selected);
    if (on) next.add(userId);
    else next.delete(userId);
    setSelected(next);
  };

  const send = async () => {
    const userIds = chosen.map(({ userId }) => userId);
    const total = { sent: 0, failed: 0, skipped: 0 };
    try {
      for (let at = 0; at < userIds.length; at += BATCH) {
        setDone(at);
        const result = await sendBatch(userIds.slice(at, at + BATCH), again);
        total.sent += result.sent;
        total.failed += result.failed;
        total.skipped += result.skipped;
      }
      const summary = [
        `${total.sent} messaged`,
        total.skipped && `${total.skipped} skipped`,
        total.failed && `${total.failed} failed`,
      ]
        .filter(Boolean)
        .join(", ");
      if (total.failed) toast.warning(summary);
      else toast.success(summary);
    } catch (error) {
      const reason = error instanceof Error ? error.message : "Unknown error";
      toast.error(
        `Stopped after ${total.sent} messages: ${reason}. You can send again: who got it is skipped.`
      );
    } finally {
      setDone(undefined);
      setConfirming(false);
      setSelected(new Set());
      await refetch();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !sending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {summary
              ? `${summary} Nothing goes out by itself.`
              : (error ?? "Looking up who can get it…")}
          </DialogDescription>
        </DialogHeader>
        {summary && (
          <>
            <blockquote className="whitespace-pre-line border-l-2 pl-3 text-sm">
              {text?.replaceAll("**", "")}
              {button && (
                <span className="text-muted-foreground mt-2 block">
                  [{button}]
                </span>
              )}
            </blockquote>
            {waiting.length > 0 && (
              <label className="flex items-center gap-3 px-3 text-sm font-medium">
                <Checkbox
                  checked={waiting.every(({ userId }) => selected.has(userId))}
                  disabled={locked}
                  onCheckedChange={(on) =>
                    setSelected(
                      new Set(
                        on === true ? waiting.map(({ userId }) => userId) : []
                      )
                    )
                  }
                />
                Everybody not sent
              </label>
            )}
            <ul className="max-h-64 overflow-auto rounded-md border text-sm max-md:max-h-[36dvh]">
              {people.map((person) => (
                <li key={person.userId.toString()}>
                  <label className="flex items-center gap-3 px-3 py-1.5 max-md:min-h-11">
                    <Checkbox
                      checked={selected.has(person.userId)}
                      disabled={
                        locked || (person.message === "sent" && !canRepeat)
                      }
                      onCheckedChange={(on) =>
                        toggle(person.userId, on === true)
                      }
                    />
                    {personName(person)}
                    {person.message !== "none" && (
                      <span className="text-muted-foreground ml-auto">
                        {person.message === "sent" ? "Sent" : "Failed"}
                      </span>
                    )}
                  </label>
                </li>
              ))}
            </ul>
            {closed && (
              <p className="text-muted-foreground text-sm">{closed}</p>
            )}
          </>
        )}
        <DialogFooter>
          {confirming ? (
            <>
              <Button
                variant="outline"
                disabled={sending}
                onClick={() => setConfirming(false)}
              >
                Back
              </Button>
              <Button disabled={sending} onClick={() => void send()}>
                {sending
                  ? `Sending ${done}/${chosen.length}…`
                  : `Yes, message ${chosen.length === 1 ? "1 person" : `${chosen.length} people`} now`}
              </Button>
            </>
          ) : (
            <Button
              disabled={!!closed || chosen.length === 0 || isFetching}
              onClick={() => setConfirming(true)}
            >
              Send to {chosen.length} selected
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
