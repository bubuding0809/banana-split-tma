import { hapticFeedback } from "@telegram-apps/sdk-react";
import { XCircle } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import MemberAvatar from "@/components/ui/MemberAvatar";

interface MemberRowProps {
  member: {
    id: string;
    firstName: string;
    lastName: string | null;
    username: string | null;
  };
  isYou: boolean;
  onRequestRemove: (member: MemberRowProps["member"]) => void;
}

function fullName(m: MemberRowProps["member"]) {
  return [m.firstName, m.lastName].filter(Boolean).join(" ");
}

function subtitle(m: MemberRowProps["member"], isYou: boolean) {
  const handle = m.username ? `@${m.username}` : "no username";
  return isYou ? `${handle} · You` : handle;
}

export default function MemberRow({
  member,
  isYou,
  onRequestRemove,
}: MemberRowProps) {
  return (
    <Cell>
      <CellMedia variant="avatar">
        <MemberAvatar userId={Number(member.id)} />
      </CellMedia>
      <CellContent>
        <CellTitle>{fullName(member)}</CellTitle>
        <CellDescription className="truncate">
          {subtitle(member, isYou)}
        </CellDescription>
      </CellContent>
      <CellAction>
        <Button
          variant="ghost"
          size="icon"
          className="text-destructive -my-1 -mr-[11px]"
          onClick={() => {
            hapticFeedback.impactOccurred("medium");
            onRequestRemove(member);
          }}
          aria-label={isYou ? "Leave group" : `Remove ${fullName(member)}`}
        >
          <XCircle className="size-[23px]" />
        </Button>
      </CellAction>
    </Cell>
  );
}
