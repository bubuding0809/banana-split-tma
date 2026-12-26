import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { trpcReact } from "@/utils/trpc";
import { ConfirmSendDialog } from "./ConfirmSendDialog";
import { ReminderDialog } from "./ReminderDialog";
import { isWaiting, personName, statusLabel, type Person } from "./status";
import { WrappedCounts } from "./WrappedCounts";
import { useSendWraps } from "./useSendWraps";
import { WrappedPreview } from "./WrappedPreview";

export function WrappedPage() {
  const utils = trpcReact.useUtils();
  const { data, error, isLoading } = trpcReact.admin.wrapList.useQuery();
  const generate = trpcReact.admin.wrapGenerate.useMutation({
    onSuccess: ({ written }) => {
      toast.success(`Worked out ${written} people. Nobody was told.`);
      void utils.admin.invalidate();
    },
    onError: ({ message }) => toast.error(message),
  });
  const { send, progress } = useSendWraps();
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<ReadonlySet<bigint>>(new Set());
  const [openId, setOpenId] = useState<bigint>();
  const [confirming, setConfirming] = useState<Person[]>([]);
  const [reminding, setReminding] = useState(false);

  const people = data?.people ?? [];
  const term = search.trim().toLowerCase();
  const shown = people.filter((person) =>
    `${personName(person)} @${person.username ?? ""}`
      .toLowerCase()
      .includes(term)
  );
  const waiting = shown.filter(isWaiting);
  const chosen = people.filter(
    (person) => isWaiting(person) && selected.has(person.userId)
  );
  const allChosen =
    waiting.length > 0 && waiting.every(({ userId }) => selected.has(userId));
  const busy = !!progress || generate.isPending;
  const again = confirming.length === 1 && confirming[0].message === "sent";

  const select = (targets: Person[], on: boolean) => {
    const next = new Set(selected);
    for (const { userId } of targets)
      if (on) next.add(userId);
      else next.delete(userId);
    setSelected(next);
  };

  const confirm = async () => {
    const targets = confirming;
    setConfirming([]);
    await send(
      targets.map(({ userId }) => userId),
      again
    );
    setSelected(new Set());
  };

  const sendButton = (
    <Button
      size="sm"
      className="w-full"
      disabled={busy || chosen.length === 0}
      onClick={() => setConfirming(chosen)}
    >
      {progress
        ? `Sending ${progress.done}/${progress.total}…`
        : `Send to ${chosen.length} selected`}
    </Button>
  );

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-col gap-3 border-b px-4 py-3 md:flex-row md:items-center md:justify-between md:gap-4 md:px-6 md:py-4">
        <div>
          <h1 className="text-xl font-semibold">
            Banana Wrapped {data?.year ?? ""}
          </h1>
          <p className="text-muted-foreground text-sm">
            {people.length} people,{" "}
            {people.filter(({ message }) => message === "sent").length} sent.
            Open a name to see their deck.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 md:flex md:items-center">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name…"
            aria-label="Search name"
            className="order-last col-span-2 md:order-none md:h-8 md:w-48"
          />
          <Button
            size="sm"
            variant="outline"
            className="max-md:px-1"
            disabled={busy}
            onClick={() => setReminding(true)}
          >
            New Year reminder…
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="max-md:order-first max-md:px-1"
            disabled={busy}
            onClick={() => generate.mutate()}
          >
            {generate.isPending ? "Working…" : "Work out numbers"}
          </Button>
          <div className="hidden md:block">{sendButton}</div>
        </div>
      </header>
      <WrappedCounts
        released={people.filter(({ releasedAt }) => releasedAt).length}
      />

      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {isLoading || error || shown.length === 0 ? (
          <p className="text-muted-foreground p-6 text-sm">
            {isLoading
              ? "Loading…"
              : (error?.message ??
                (term
                  ? "Nobody by that name."
                  : 'Nothing yet. Start with "Work out numbers": it tells nobody.'))}
          </p>
        ) : (
          <>
            <div className="bg-muted sticky top-0 z-10 flex items-center text-sm font-medium">
              <label className="flex flex-1 items-center gap-3 py-3 pl-4 md:gap-4 md:py-2 md:pl-6">
                <Checkbox
                  aria-label="Select everybody not sent"
                  checked={allChosen}
                  disabled={busy || waiting.length === 0}
                  onCheckedChange={(on) => select(waiting, on === true)}
                />
                <span className="md:hidden">
                  Everybody not sent ({waiting.length})
                </span>
                <span className="hidden md:inline">Name</span>
              </label>
              <span className="hidden w-28 px-2 text-right md:block">
                Expenses
              </span>
              <span className="hidden w-64 px-6 md:block">Status</span>
            </div>
            <ul className="text-sm">
              {shown.map((person) => (
                <li
                  key={person.userId.toString()}
                  className="hover:bg-muted/50 flex items-center border-b"
                >
                  <span className="flex w-9 shrink-0 pl-4 md:w-10 md:pl-6">
                    {isWaiting(person) && (
                      <Checkbox
                        aria-label={`Select ${personName(person)}`}
                        checked={selected.has(person.userId)}
                        disabled={busy}
                        onCheckedChange={(on) => select([person], on === true)}
                      />
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpenId(person.userId)}
                    className="group flex min-w-0 flex-1 items-center gap-2 py-2.5 pl-3 pr-3 text-left md:py-2 md:pr-0"
                  >
                    <span className="min-w-0 flex-1 md:flex md:gap-1">
                      <span className="block truncate font-medium underline-offset-4 group-hover:underline">
                        {personName(person)}
                      </span>
                      <span className="text-muted-foreground block truncate">
                        <span className="md:hidden">
                          {person.expenses} expenses
                          {person.username && " · "}
                        </span>
                        {person.username && `@${person.username}`}
                      </span>
                    </span>
                    <span className="hidden w-28 px-2 text-right tabular-nums md:block">
                      {person.expenses}
                    </span>
                    <span
                      className={cn(
                        "max-w-28 shrink-0 text-right md:w-64 md:max-w-none md:px-6 md:text-left",
                        person.message === "failed" && "text-destructive"
                      )}
                    >
                      {statusLabel(person)}
                    </span>
                    <ChevronRight className="text-muted-foreground size-4 shrink-0 md:hidden" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </main>

      {(chosen.length > 0 || progress) && (
        <div className="bg-background grid border-t px-4 py-3 md:hidden">
          {sendButton}
        </div>
      )}

      <WrappedPreview
        person={people.find(({ userId }) => userId === openId)}
        year={data?.year ?? 0}
        sending={busy}
        onSend={(person) => setConfirming([person])}
        onClose={() => setOpenId(undefined)}
      />
      {reminding && <ReminderDialog onClose={() => setReminding(false)} />}
      <ConfirmSendDialog
        people={confirming}
        again={again}
        onConfirm={() => void confirm()}
        onClose={() => setConfirming([])}
      />
    </div>
  );
}
