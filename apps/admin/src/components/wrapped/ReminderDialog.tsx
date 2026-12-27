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
import { trpcReact } from "@/utils/trpc";
import { personName } from "./status";

/** As many as the server takes in one request. */
const BATCH = 50;

/** Shows who the New Year reminder would go to. Nobody is ticked at first. */
export function ReminderDialog({ onClose }: { onClose: () => void }) {
  const { data, error, isFetching, refetch } =
    trpcReact.admin.wrapReminderList.useQuery(undefined, {
      // Always as things are now, because people settle up.
      staleTime: 0,
      gcTime: 0,
      refetchOnWindowFocus: false,
    });
  const { mutateAsync } = trpcReact.admin.wrapReminderSend.useMutation();
  const [selected, setSelected] = useState<ReadonlySet<bigint>>(new Set());
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState<number>();

  const people = data?.people ?? [];
  const waiting = people.filter(({ message }) => message !== "sent");
  const chosen = waiting.filter(({ userId }) => selected.has(userId));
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
        const result = await mutateAsync({
          userIds: userIds.slice(at, at + BATCH),
        });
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
          <DialogTitle>New Year reminder {data?.year}</DialogTitle>
          <DialogDescription>
            {data
              ? `${people.length === 1 ? "1 person has" : `${people.length} people have`} open balances right now. Nothing goes out by itself.`
              : (error?.message ?? "Looking up who has open balances…")}
          </DialogDescription>
        </DialogHeader>
        {data && (
          <>
            <blockquote className="border-l-2 pl-3 text-sm">
              {data.text}
            </blockquote>
            {waiting.length > 0 && (
              <label className="flex items-center gap-3 px-3 text-sm font-medium">
                <Checkbox
                  checked={chosen.length === waiting.length}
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
                      disabled={locked || person.message === "sent"}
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
            {!data.canSend && (
              <p className="text-muted-foreground text-sm">
                Can only be sent in January.
              </p>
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
              disabled={!data?.canSend || chosen.length === 0 || isFetching}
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
