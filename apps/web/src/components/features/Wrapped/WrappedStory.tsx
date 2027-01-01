import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { prefersCalm } from "@repo/wrapped/Banana";
import picture from "@repo/wrapped/confetti.webp";
import { trpc } from "@/utils/trpc";
import { isTouring } from "../Spaces/tour/tour";
import { burst } from "./confetti";
import { lastOpened } from "./opened";

/** One burst each time the app opens, or it gets annoying. */
let hasBurst = false;

/** Only there in December and January, for people who have one. */
export const useWrappedStory = () => {
  const [opened] = useState(lastOpened);
  const { data } = trpc.wrapped.getStatus.useQuery(undefined, {
    staleTime: Infinity,
  });
  if (!data?.available) return null;
  return { year: data.year, isNew: opened !== data.year };
};

interface WrappedStoryProps {
  year: number;
  isNew: boolean;
}

/**
 * Your Wrapped, like a story among the pictures of your groups. It stays once
 * opened, because for some people it is the only way back.
 */
const WrappedStory = ({ year, isNew }: WrappedStoryProps) => {
  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!isNew || hasBurst || prefersCalm()) return;
    let stop = () => {};
    // When the page has settled and people are looking at it.
    const timer = setTimeout(() => {
      // Not over the walkthrough of the page either.
      if (!ref.current || isTouring()) return;
      hasBurst = true;
      stop = burst(ref.current);
    }, 600);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [isNew]);

  return (
    <Link
      ref={ref}
      to="/wrapped"
      search={{ title: "" }}
      aria-label={`Your ${year} Wrapped${isNew ? ", new" : ""}`}
      onClick={() => hapticFeedback.impactOccurred.ifAvailable("light")}
      className="flex w-[74px] flex-none flex-col items-center gap-1.5 pt-1.5 active:opacity-70"
    >
      <span
        className={cn(
          "grid size-[58px] scale-[.86] place-items-center rounded-full",
          isNew
            ? "bg-[conic-gradient(from_210deg,#ffd000,#ff5a3c,#ff3d8b,#ffd000)]"
            : "bg-border"
        )}
      >
        <span className="bg-background grid size-[53.5px] place-items-center rounded-full">
          <span className="grid size-12 place-items-center overflow-hidden rounded-full bg-[#ff5a3c]">
            <img src={picture} alt="" className="size-[46px] object-contain" />
          </span>
        </span>
      </span>
      <span className="text-caption text-muted-foreground max-w-full truncate px-0.5">
        Wrapped
      </span>
    </Link>
  );
};

export default WrappedStory;
