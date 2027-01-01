import { type ReactNode, useCallback, useEffect, useState } from "react";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ArrowRight, ArrowUp, Merge } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";
import { cn } from "@repo/ui/lib/utils";
import { Flecks } from "../../Moments/BananaPeek";
import AppLogo from "../../Settings/AppLogo";
import Finger from "./Finger";

interface SceneProps {
  /** They did it, and have seen what it does. */
  onDone: () => void;
}

/** Once tapped, it plays for `ms` and then goes on. */
const usePlay = (onDone: () => void, ms: number) => {
  const [played, setPlayed] = useState(false);
  useEffect(() => {
    if (!played) return;
    const timer = setTimeout(onDone, ms);
    return () => clearTimeout(timer);
  }, [played, onDone, ms]);
  const play = () => {
    setPlayed(true);
    hapticFeedback.notificationOccurred.ifAvailable("success");
  };
  return [played, play] as const;
};

const Picture = ({
  emoji,
  color,
  size = "size-[72px] text-[36px]",
}: {
  emoji: string;
  color: string;
  size?: string;
}) => (
  <span
    className={cn("grid place-items-center rounded-full", size)}
    style={{ background: color }}
  >
    {emoji}
  </span>
);

const Amount = ({ children, owed }: { children: ReactNode; owed: boolean }) => (
  <span
    className={cn(
      "absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full px-2 text-[15px] font-bold tabular-nums leading-[22px] text-white ring-2 ring-white",
      owed ? "bg-[#1f8a3b]" : "bg-[#d3362a]"
    )}
  >
    {children}
  </span>
);

const DEBTS = [
  { emoji: "🏠", color: "#4cc38a", amount: "−20", owed: false },
  { emoji: "🏝️", color: "#ff8a5c", amount: "+35", owed: true },
  { emoji: "🍜", color: "#4f9bff", amount: "−5", owed: false },
];

/** What one friend has with you in three groups, made one. Nothing is real. */
export const CombineScene = ({ onDone }: SceneProps) => {
  const [played, play] = usePlay(onDone, 1900);
  return (
    <div className="flex flex-col items-center">
      <Picture emoji="🦊" color="#ffd60a" size="size-20 text-[44px]" />
      <span className="mt-1.5 text-[17px] font-semibold text-white">Alex</span>
      <div className="relative mt-5 flex gap-7">
        {DEBTS.map(({ emoji, color, amount, owed }, i) => (
          <span
            key={emoji}
            className={cn(
              "relative transition-[translate,opacity,scale] duration-500 ease-[cubic-bezier(.5,-0.4,.7,1)]",
              played && i !== 1 && "scale-50 opacity-0"
            )}
            style={played ? { translate: `${(1 - i) * 100}px` } : undefined}
          >
            <Picture emoji={emoji} color={color} />
            {!(played && i === 1) && <Amount owed={owed}>{amount}</Amount>}
          </span>
        ))}
        {played && (
          <span className="tour-pop absolute left-1/2 top-0 -ml-9 [animation-delay:.42s]">
            <Flecks />
            <Picture emoji="🏝️" color="#ff8a5c" />
            <Amount owed>+10</Amount>
          </span>
        )}
      </div>
      <button
        type="button"
        aria-label="Combine 3 debts into 1"
        disabled={played}
        onClick={play}
        className={cn(
          "bg-card text-foreground relative mt-11 flex h-12 items-center gap-2 rounded-full pl-2 pr-5 text-[17px] font-medium transition-opacity duration-200",
          played && "opacity-0"
        )}
      >
        <IconTile color="purple" className="size-8 rounded-full [&>svg]:size-4">
          <Merge className="rotate-180" />
        </IconTile>
        Combine
        <span className="text-muted-foreground flex items-center gap-0.5">
          3 <ArrowRight className="size-3.5" /> 1
        </span>
        <span className="tour-finger left-1/2 top-3/4" data-taps>
          <Finger />
        </span>
      </button>
    </div>
  );
};

/** A message to an AI app becomes an expense. Nothing is real here either. */
export const AskScene = ({
  onDone,
  onConnect,
}: SceneProps & { onConnect: () => void }) => {
  const [landed, setLanded] = useState(false);
  const land = useCallback(() => setLanded(true), []);
  const [played, play] = usePlay(land, 1100);
  return (
    <div className="flex w-[300px] flex-col">
      <div className="mb-5 flex justify-center gap-3">
        {(["Claude", "ChatGPT", "Muse", "Grok"] as const).map((app) => (
          <AppLogo key={app} app={app} className="size-11 rounded-[12px]" />
        ))}
      </div>
      <div className="h-[74px]">
        {played && (
          <div className="tour-pop bg-card text-foreground relative flex items-center gap-3 rounded-[20px] p-3 [animation-delay:.6s]">
            <Flecks />
            <Picture
              emoji="🍕"
              color="#ffe2c7"
              size="size-11 flex-none text-[24px]"
            />
            <span className="min-w-0 flex-1 font-semibold">
              Pizza
              <span className="text-muted-foreground block text-[14px] font-normal">
                Split 4 ways
              </span>
            </span>
            <span className="font-semibold tabular-nums">SGD 60.00</span>
          </div>
        )}
      </div>
      <div className="relative">
        <button
          type="button"
          aria-label="Send: Pizza 60, split with Flat"
          disabled={played}
          onClick={play}
          className={cn(
            "bg-card text-foreground h-13 relative mt-4 flex w-full items-center justify-between rounded-full pl-5 pr-1.5 text-[17px] transition-[translate,opacity,scale] duration-500",
            played && "-translate-y-16 scale-75 opacity-0"
          )}
        >
          Pizza 60, split with Flat
          <span className="bg-primary relative grid size-10 place-items-center rounded-full text-white">
            <ArrowUp className="size-5" strokeWidth={2.6} />
            <span className="tour-finger left-1/2 top-2/3" data-taps>
              <Finger />
            </span>
          </span>
        </button>
        {landed && (
          <div className="tour-pop absolute inset-x-0 top-6 flex flex-col gap-1">
            <button
              type="button"
              onClick={onConnect}
              className="bg-primary h-12 rounded-full text-[17px] font-semibold text-white"
            >
              Connect yours
            </button>
            <button
              type="button"
              onClick={onDone}
              className="h-12 text-[17px] font-medium text-white/80"
            >
              Done
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
