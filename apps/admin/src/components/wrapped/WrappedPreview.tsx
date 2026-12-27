import type { ComponentProps } from "react";
import { Note, WrappedDeck } from "@repo/wrapped";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { trpcReact } from "@/utils/trpc";
import { personName, statusLabel, type Person } from "./status";

/** Buttons only work for the person, so here they do nothing. */
const NO_ACTIONS = {};
/** The most anyone sees. What they really get depends on what they have used. */
const ALL_IDEAS: ComponentProps<typeof WrappedDeck>["ideas"] = [
  "spending",
  "recurring",
  "claude",
];
const EXAMPLE_NOTES = (
  <>
    <Note index={0} text="You owe a friend" amount="Example" action="Settle" />
    <Note index={1} text="A friend owes you" amount="Example" action="Nudge" />
  </>
);

type Props = {
  person: Person | undefined;
  year: number;
  sending: boolean;
  onSend: (person: Person) => void;
  onClose: () => void;
};

export function WrappedPreview({
  person,
  year,
  sending,
  onSend,
  onClose,
}: Props) {
  const { data, error } = trpcReact.admin.wrapGet.useQuery(
    { userId: Number(person?.userId ?? 0) },
    { enabled: !!person }
  );

  return (
    <Sheet open={!!person} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full gap-3 sm:max-w-md">
        {person && (
          <>
            <SheetHeader className="pb-0">
              <SheetTitle>{personName(person)}</SheetTitle>
              <SheetDescription>
                {statusLabel(person)}. Private screens included.{" "}
                <span className="max-md:hidden">
                  This is their whole {year}. Features they already use are left
                  out in the app.{" "}
                </span>
                The balances here are examples.
              </SheetDescription>
            </SheetHeader>
            {/* Safari gives the deck no width when it only has a shape. */}
            <div className="mx-4 flex min-h-0 flex-1 items-center justify-center [container-type:size]">
              {data?.wrapped ? (
                <WrappedDeck
                  key={person.userId.toString()}
                  data={data.wrapped}
                  ideas={ALL_IDEAS}
                  actions={NO_ACTIONS}
                  notes={EXAMPLE_NOTES}
                  isSquare={false}
                  link="t.me/BananaSplitzBot"
                  className="relative aspect-[9/17] w-[min(100cqw,calc(100cqh*9/17))] shrink-0 overflow-hidden rounded-3xl py-4"
                />
              ) : (
                <p className="text-muted-foreground text-sm">
                  {error?.message ?? (data ? "Nothing to show." : "Loading…")}
                </p>
              )}
            </div>
            <SheetFooter>
              <Button
                disabled={sending || !data?.wrapped}
                onClick={() => onSend(person)}
              >
                {person.message === "sent"
                  ? "Send again"
                  : `Send to ${person.firstName}`}
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
