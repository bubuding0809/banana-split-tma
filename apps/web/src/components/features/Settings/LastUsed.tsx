import { formatDistanceToNow } from "date-fns";
import { CellCaption } from "@repo/ui/components/cell";

/** The green dot of a working connection, and when it last did something. */
const LastUsed = ({ at }: { at: Date }) => (
  <CellCaption className="flex items-center gap-1.5">
    <span aria-hidden className="bg-success size-2 flex-none rounded-full" />
    <span className="truncate">
      {Date.now() - at.getTime() < 60_000
        ? "Just now"
        : formatDistanceToNow(at, { addSuffix: true })}
    </span>
  </CellCaption>
);

export default LastUsed;
