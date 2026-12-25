import { useState } from "react";
import {
  ActionSlide,
  actionTexts,
  type Wrapped,
  useReceipt,
  WrappedDeck,
} from "@repo/wrapped";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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

const Receipt = ({ data }: { data: Wrapped }) => {
  const [showAmounts, setShowAmounts] = useState(false);
  const { picture, failed, alt } = useReceipt(data, {
    showAmounts,
    link: "t.me/BananaSplitzBot",
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center gap-3">
      <div className="flex min-h-0 flex-1 items-center">
        {picture && (
          <img
            src={picture.url}
            alt={alt}
            className="max-h-full max-w-full object-contain"
          />
        )}
        {failed && <p>The receipt could not be drawn.</p>}
      </div>
      <label className="flex items-center gap-2 text-sm">
        <Checkbox
          checked={showAmounts}
          onCheckedChange={(checked) => setShowAmounts(checked === true)}
          className="border-current"
        />
        Show amounts
      </label>
    </div>
  );
};

/** Without their balances and button, which only work for the person. */
const actions = (data: Wrapped) => {
  const { square, nextGroup } = actionTexts(data);
  return [
    {
      id: "square",
      tone: "green" as const,
      content: (
        <ActionSlide {...square}>
          <p className="mt-5 rounded-2xl border border-current p-4 text-sm opacity-75">
            In the app their balances of that moment are here. Once everything
            is settled it says: All square. Clean start.
          </p>
        </ActionSlide>
      ),
    },
    {
      id: "news",
      tone: "cream" as const,
      content: (
        <ActionSlide
          label="New in Banana"
          headline="What they haven't tried."
          line="Up to three screens in the app, one for each new feature they haven't used yet."
        >
          <p className="mt-5 rounded-2xl border border-current p-4 text-sm opacity-75">
            Each shows where to find it, and has a button to try it: expenses
            that repeat, moving a debt, own categories, connecting Claude.
          </p>
        </ActionSlide>
      ),
    },
    {
      id: "next-group",
      tone: "banana" as const,
      content: (
        <ActionSlide {...nextGroup}>
          <p className="mt-6 rounded-full bg-[#1c1606] p-3 text-center font-semibold text-[#ffe135]">
            Add Banana to a group
          </p>
        </ActionSlide>
      ),
    },
  ];
};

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
      <SheetContent className="sm:max-w-md">
        {person && (
          <>
            <SheetHeader className="pb-0">
              <SheetTitle>{personName(person)}</SheetTitle>
              <SheetDescription>
                {statusLabel(person)}. This is their whole {year}, private cards
                included.
              </SheetDescription>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 justify-center px-4">
              {data?.wrapped ? (
                <WrappedDeck
                  key={person.userId.toString()}
                  data={data.wrapped}
                  actions={actions(data.wrapped)}
                  receipt={<Receipt data={data.wrapped} />}
                  className="relative aspect-[9/17] max-h-full max-w-full overflow-hidden rounded-3xl py-4"
                />
              ) : (
                <p className="text-muted-foreground self-center text-sm">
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
