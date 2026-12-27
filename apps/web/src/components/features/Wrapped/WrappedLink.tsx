import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { prefersCalm } from "@repo/wrapped/Banana";
import EntryArt from "@repo/wrapped/EntryArt";
import { trpc } from "@/utils/trpc";
import { burst } from "./confetti";
import { lastOpened } from "./opened";

/** One burst each time the app opens, or it gets annoying. */
let hasBurst = false;

/**
 * Only there in December and January, for people who have one. Once opened it
 * makes itself small, because for some people it is the only way back.
 */
const WrappedLink = () => {
  const [opened] = useState(lastOpened);
  const { data } = trpc.wrapped.getStatus.useQuery(undefined, {
    staleTime: Infinity,
  });
  const isNew = !!data?.available && opened !== data.year;

  const ref = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    if (!isNew || hasBurst || prefersCalm()) return;
    let stop = () => {};
    // When the page has settled and people are looking at it.
    const timer = setTimeout(() => {
      if (!ref.current) return;
      hasBurst = true;
      stop = burst(ref.current);
    }, 600);
    return () => {
      clearTimeout(timer);
      stop();
    };
  }, [isNew]);

  if (!data?.available) return null;
  const { year } = data;

  return (
    <Link
      ref={ref}
      to="/wrapped"
      search={{ title: "" }}
      onClick={() => hapticFeedback.impactOccurred.ifAvailable("light")}
      className="rounded-card mx-4 mb-6 block overflow-hidden bg-[#ff5a3c] text-[#fffdf3] active:opacity-80"
    >
      {isNew && <EntryArt year={year} />}
      <div className="relative flex min-h-14 items-center justify-between gap-3 bg-[#c93018] py-2.5 pl-4 pr-3">
        <span className="text-body font-semibold">
          {isNew ? "Your year is wrapped" : `Your ${year} Wrapped`}
        </span>
        <span className="text-callout flex-none rounded-full bg-[#ffe135] px-4 py-2 font-semibold text-[#1c1606]">
          {isNew ? "Open" : "Watch again"}
        </span>
      </div>
    </Link>
  );
};

export default WrappedLink;
