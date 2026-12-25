import { Link } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { useState } from "react";
import EntryArt from "@repo/wrapped/EntryArt";
import { trpc } from "@/utils/trpc";

/** The year whose story was opened on this phone. */
const OPENED_KEY = "wrapped-opened";
const lastOpened = () => {
  try {
    return Number(localStorage.getItem(OPENED_KEY));
  } catch {
    return 0;
  }
};
const saveOpened = (year: number) => {
  try {
    localStorage.setItem(OPENED_KEY, String(year));
  } catch {
    // Then it stays big.
  }
};

/**
 * Only there in December and January, for people who have one. Once opened it
 * makes itself small, because for some people it is the only way back.
 */
const WrappedLink = () => {
  const [opened] = useState(lastOpened);
  const { data } = trpc.wrapped.getStatus.useQuery(undefined, {
    staleTime: Infinity,
  });
  if (!data?.available) return null;
  const { year } = data;
  const isNew = opened !== year;

  return (
    <Link
      to="/wrapped"
      search={{ title: "" }}
      onClick={() => {
        saveOpened(year);
        hapticFeedback.impactOccurred.ifAvailable("light");
      }}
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
