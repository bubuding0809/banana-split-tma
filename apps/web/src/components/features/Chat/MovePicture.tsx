import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import type { BananaName } from "@repo/wrapped/Banana";
import { cn } from "@repo/ui/lib/utils";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import BananaPeek from "../Moments/BananaPeek";

export interface MoveGroup {
  chatId: number;
  chatTitle: string;
}

export const GroupAvatar = ({
  group: { chatId, chatTitle },
  size,
}: {
  group: MoveGroup;
  size?: number;
}) => {
  const photoUrl = getChatPhotoUrl(chatId);
  return (
    <Avatar size={size}>
      {photoUrl && <AvatarImage src={photoUrl} alt="" />}
      <AvatarFallback seed={chatTitle}>
        {chatTitle.charAt(0).toUpperCase()}
      </AvatarFallback>
    </Avatar>
  );
};

const Place = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="flex w-24 flex-col items-center gap-1.5">
    {children}
    <span className="text-footnote line-clamp-2 min-h-9 text-balance text-center font-medium [overflow-wrap:anywhere]">
      {label}
    </span>
  </div>
);

interface MovePictureProps {
  from: MoveGroup;
  /** Left out when it is still to be chosen. */
  to?: MoveGroup;
  /** What moves, like "SGD 20.00". */
  amount: string;
  /** Where the amount is. `sent` waits there until it has `landed`. */
  phase: "start" | "sent" | "landed";
  /** Comes up behind the group when it lands. */
  banana?: BananaName;
}

/** Two groups, and the debt that goes from one to the other. */
const MovePicture = ({ from, to, amount, phase, banana }: MovePictureProps) => {
  const landed = phase === "landed";
  return (
    <div className="relative mx-auto flex w-[272px] justify-between pt-11">
      {/* Between the two pictures, at half their height. */}
      <svg
        aria-hidden
        viewBox="0 0 88 12"
        className="text-muted-foreground/60 absolute left-[92px] top-[70px] h-3 w-[88px] fill-none stroke-current"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1 6H82" strokeDasharray="0.1 6" />
        <path d="M81 1.5 86 6l-5 4.5" />
      </svg>
      <span
        className={cn(
          "absolute left-12 top-0 z-20 transition-[translate] duration-500 ease-[cubic-bezier(0.65,0,0.35,1)] motion-reduce:transition-none",
          phase !== "start" && "translate-x-44"
        )}
      >
        <span
          className={cn(
            "block -translate-x-1/2",
            phase === "sent" && "motion-safe:animate-carry"
          )}
        >
          <span
            className={cn(
              "bg-primary text-primary-foreground text-callout block whitespace-nowrap rounded-full px-3 py-1 font-semibold tabular-nums",
              landed && banana && "motion-safe:animate-absorbed"
            )}
          >
            {amount}
          </span>
        </span>
      </span>
      <Place label={from.chatTitle}>
        <GroupAvatar group={from} size={64} />
      </Place>
      <Place label={to?.chatTitle ?? "Which group?"}>
        <span className="relative">
          {landed && banana && (
            <BananaPeek
              name={banana}
              stays
              className="bottom-9 left-[52px] z-0 size-14"
            />
          )}
          {/* A new group flips in, so it is clear what changed. */}
          <span
            key={to?.chatId}
            className="motion-safe:animate-flip-in relative z-10 block"
          >
            {to ? (
              <GroupAvatar group={to} size={64} />
            ) : (
              <span className="border-muted-foreground/40 text-muted-foreground grid size-16 place-items-center rounded-full border-2 border-dashed">
                <Plus aria-hidden className="size-6" />
              </span>
            )}
          </span>
        </span>
      </Place>
    </div>
  );
};

export default MovePicture;
