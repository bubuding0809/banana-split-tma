import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { trpcReact } from "@/utils/trpc";
import { ConfirmSendDialog } from "./ConfirmSendDialog";
import { ReminderDialog } from "./ReminderDialog";
import { isWaiting, personName, statusLabel, type Person } from "./status";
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

  return (
    <div className="flex h-full flex-col">
      <header className="flex items-center justify-between gap-4 border-b px-6 py-4">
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
        <div className="flex items-center gap-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name…"
            aria-label="Search name"
            className="h-8 w-48"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => setReminding(true)}
          >
            New Year reminder…
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={busy}
            onClick={() => generate.mutate()}
          >
            {generate.isPending ? "Working…" : "Work out numbers"}
          </Button>
          <Button
            size="sm"
            disabled={busy || chosen.length === 0}
            onClick={() => setConfirming(chosen)}
          >
            {progress
              ? `Sending ${progress.done}/${progress.total}…`
              : `Send to ${chosen.length} selected`}
          </Button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-auto">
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
          <table className="w-full text-sm">
            <thead className="bg-muted sticky top-0 text-left">
              <tr>
                <th className="w-12 py-2 pl-6">
                  <Checkbox
                    aria-label="Select everybody not sent"
                    checked={allChosen}
                    disabled={busy || waiting.length === 0}
                    onCheckedChange={(on) => select(waiting, on === true)}
                  />
                </th>
                <th className="px-2 py-2 font-medium">Name</th>
                <th className="w-28 px-2 py-2 text-right font-medium">
                  Expenses
                </th>
                <th className="w-64 px-6 py-2 font-medium">Status</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((person) => (
                <tr
                  key={person.userId.toString()}
                  className="hover:bg-muted/50 border-b"
                >
                  <td className="py-2 pl-6">
                    {isWaiting(person) && (
                      <Checkbox
                        aria-label={`Select ${personName(person)}`}
                        checked={selected.has(person.userId)}
                        disabled={busy}
                        onCheckedChange={(on) => select([person], on === true)}
                      />
                    )}
                  </td>
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => setOpenId(person.userId)}
                      className="font-medium underline-offset-4 hover:underline"
                    >
                      {personName(person)}
                    </button>
                    {person.username && (
                      <span className="text-muted-foreground">
                        {" "}
                        @{person.username}
                      </span>
                    )}
                  </td>
                  <td className="px-2 py-2 text-right tabular-nums">
                    {person.expenses}
                  </td>
                  <td className="px-6 py-2">{statusLabel(person)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </main>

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
