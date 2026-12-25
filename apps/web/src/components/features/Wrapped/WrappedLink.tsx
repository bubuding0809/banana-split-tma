import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ReceiptText } from "lucide-react";
import {
  Cell,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile } from "@repo/ui/components/icon-tile";
import { trpc } from "@/utils/trpc";

/** Only there in December and January, for people with enough bills. */
const WrappedLink = () => {
  const { data } = trpc.wrapped.getStatus.useQuery(undefined, {
    staleTime: Infinity,
  });
  if (!data?.available) return null;

  return (
    <Cell
      render={
        <Link
          onClick={() => hapticFeedback.impactOccurred("light")}
          to="/wrapped"
          search={{ title: "" }}
        />
      }
    >
      <CellMedia>
        <IconTile color="orange">
          <ReceiptText />
        </IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>Banana Wrapped</CellTitle>
        <CellCaption>Your {data.year}, itemised</CellCaption>
      </CellContent>
      <CellChevron />
    </Cell>
  );
};

export default WrappedLink;
