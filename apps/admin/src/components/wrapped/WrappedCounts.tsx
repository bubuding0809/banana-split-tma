import { useState } from "react";
import type { inferRouterOutputs } from "@trpc/server";
import { ChevronRight } from "lucide-react";
import type { AppRouter } from "@dko/trpc";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { trpcReact } from "@/utils/trpc";

type Counts = inferRouterOutputs<AppRouter>["admin"]["wrapCounts"];

const SLIDE_NAMES: Record<Counts["slides"][number]["id"], string> = {
  cover: "Cover",
  split: "You fronted",
  debtor: "Owed you most",
  speed: "Quickest and slowest",
  person: "Top friend",
  category: "Top category",
  "grew-up": "New in Banana",
  answer: "The receipt",
  square: "Start square",
  spending: "Try snapshots",
  recurring: "Try recurring",
  claude: "Connect to Claude",
  "next-group": "Add to a group",
  "own-year": "Track your own",
  thanks: "Thank you",
};

const Bar = ({
  name,
  count,
  total,
  note,
}: {
  name: string;
  count: number;
  total: number;
  note?: string | false;
}) => {
  const percent = total
    ? Math.min(100, Math.round((count / total) * 100))
    : null;
  return (
    <li>
      <div className="flex justify-between gap-3">
        <span>
          {name}
          {note && <span className="text-muted-foreground"> · {note}</span>}
        </span>
        <span className="tabular-nums">
          {count}
          <span className="text-muted-foreground"> of {total}</span>
          <span className="inline-block w-12 text-right font-medium">
            {percent === null ? "–" : `${percent}%`}
          </span>
        </span>
      </div>
      <div aria-hidden className="bg-muted mt-1.5 h-2 rounded-full">
        <div
          className="bg-primary h-full rounded-full"
          style={{ width: `${percent ?? 0}%` }}
        />
      </div>
    </li>
  );
};

/** How far people get. Only totals: nobody can see here who did what. */
export function WrappedCounts({ released }: { released: number }) {
  const [open, setOpen] = useState(false);
  const { data } = trpcReact.admin.wrapCounts.useQuery();
  if (!data || !released) return null;
  const { since, fromMessage, fromCard, fromBefore, shared, slides } = data;
  const opened = fromMessage + fromCard + fromBefore;
  // Of the earlier ones we do not know if they shared.
  const watched = slides.find(({ id }) => id === "cover")?.seen ?? 0;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="hover:bg-muted/50 flex min-h-11 w-full items-center gap-4 border-b px-4 text-left text-sm md:px-6"
      >
        <span>
          <b className="font-semibold tabular-nums">{opened}</b> of {released}{" "}
          opened
        </span>
        <span>
          <b className="font-semibold tabular-nums">{shared}</b> tapped Share
        </span>
        <ChevronRight className="text-muted-foreground ml-auto size-4 shrink-0" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent className="w-full gap-0 sm:max-w-md">
          <SheetHeader>
            <SheetTitle>How far people get</SheetTitle>
            <SheetDescription>
              {since
                ? `Counted since ${since.toLocaleString("en-SG", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}, once per phone. Only totals, no names.`
                : "Nobody has opened it since counting began. Only totals, no names."}
            </SheetDescription>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm">
            <ul className="grid gap-4">
              <Bar name="Opened" count={opened} total={released} />
              <Bar name="From the message" count={fromMessage} total={opened} />
              <Bar name="From the You page" count={fromCard} total={opened} />
              {fromBefore > 0 && (
                <Bar
                  name="Before counting began"
                  count={fromBefore}
                  total={opened}
                />
              )}
              <Bar name="Tapped Share" count={shared} total={watched} />
            </ul>
            <h3 className="mb-1 mt-7 font-semibold">Reached each slide</h3>
            <p className="text-muted-foreground mb-4">
              Out of those who have that slide.
            </p>
            <ul className="grid gap-4">
              {slides.map((slide) => (
                <Bar
                  key={slide.id}
                  name={SLIDE_NAMES[slide.id]}
                  count={slide.seen}
                  total={slide.has}
                  note={slide.shared > 0 && `${slide.shared} shared`}
                />
              ))}
            </ul>
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
