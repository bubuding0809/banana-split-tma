import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@repo/ui/components/avatar";
import Banana from "@repo/wrapped/Banana";
import { cn } from "@repo/ui/lib/utils";
import { getChatPhotoUrl } from "@/utils/chatPhoto";
import { Flecks } from "../Moments/BananaPeek";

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
    <span className="text-footnote wrap-anywhere line-clamp-2 min-h-9 text-balance text-center font-medium">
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
  /** Where the amount is. With `sent` it is next to the group, waiting. */
  phase: "start" | "sent" | "landed";
  /** Banana brings it there. */
  carried?: boolean;
}

/** The way of Banana and what it carries, there and back. */
const WAY =
  "duration-900 ease-[cubic-bezier(0.45,0.05,0.55,0.95)] motion-reduce:transition-none";

/** Two groups, and the debt that goes from one to the other. */
const MovePicture = ({
  from,
  to,
  amount,
  phase,
  carried,
}: MovePictureProps) => {
  const landed = phase === "landed";
  return (
    <div className="relative mx-auto flex w-[272px] justify-between pt-11">
      {/* Between the two pictures, at half their height. */}
      <svg
        aria-hidden
        viewBox="0 0 88 12"
        className={cn(
          "text-muted-foreground/60 absolute left-[92px] top-[70px] h-3 w-[88px] fill-none stroke-current transition-opacity duration-200",
          carried && phase !== "start" && "motion-safe:opacity-0"
        )}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M1 6H82" strokeDasharray="0.1 6" />
        <path d="M81 1.5 86 6l-5 4.5" />
      </svg>
      {/* Comes out from behind the first group, and stops before the other. */}
      {carried && (
        <span
          aria-hidden
          className={cn(
            "absolute left-4 top-11 z-0 size-16 transition-[translate,opacity] motion-reduce:hidden",
            WAY,
            // It is all there before it can be seen.
            "[transition-duration:900ms,120ms]",
            phase === "start" ? "opacity-0" : "translate-x-27"
          )}
        >
          <span className={cn("block", phase === "sent" && "animate-walk")}>
            <Banana name="dancing" className="size-16" />
          </span>
        </span>
      )}
      <span
        className={cn(
          "absolute left-12 top-0 z-20 transition-[translate]",
          WAY,
          phase === "sent" && "translate-x-27 translate-y-4",
          landed && "translate-x-44 duration-300"
        )}
      >
        <span className="block -translate-x-1/2">
          <span
            className={cn(
              "bg-primary text-primary-foreground text-callout block whitespace-nowrap rounded-full px-3 py-1 font-semibold tabular-nums",
              phase === "sent" && "motion-safe:animate-walk",
              landed && carried && "motion-safe:animate-toss"
            )}
          >
            {amount}
          </span>
        </span>
      </span>
      <Place label={from.chatTitle}>
        <span className="relative z-10">
          <GroupAvatar group={from} size={64} />
        </span>
      </Place>
      <Place label={to?.chatTitle ?? "Which group?"}>
        <span className="relative z-10">
          {landed && carried && (
            <span
              aria-hidden
              className="absolute inset-x-0 bottom-6 h-0 motion-reduce:hidden"
            >
              <Flecks />
            </span>
          )}
          {/* A new group flips in, so it is clear what changed. */}
          <span
            key={to?.chatId}
            className="motion-safe:animate-flip-in relative block"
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
