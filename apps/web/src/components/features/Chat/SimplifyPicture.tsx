import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { cn } from "@/utils/cn";
import BananaPeek from "../Moments/BananaPeek";

/** Starts almost right away, and plays again for who missed it. */
const PHASES_MS = [1000, 2600, 1400];

const MOVES =
  "duration-500 ease-[cubic-bezier(0.5,1.5,0.5,1)] motion-reduce:transition-none";

interface PersonProps {
  name: string;
  emoji: string;
  className: string;
  /** Next to the picture, where something hangs under it. */
  beside?: boolean;
  /** Has nothing left to pay or to get. */
  done?: boolean;
}

const Person = ({ name, emoji, className, beside, done }: PersonProps) => (
  <div
    className={cn(
      "absolute flex w-16 flex-col items-center gap-0.5",
      className
    )}
  >
    <span className="relative">
      <Avatar size={48}>
        <AvatarFallback seed={name}>{emoji}</AvatarFallback>
      </Avatar>
      {done && (
        <span className="bg-success ring-card motion-safe:animate-tick absolute -bottom-0.5 -right-0.5 grid size-[18px] place-items-center rounded-full text-white ring-2">
          <Check className="size-3" strokeWidth={3.5} />
        </span>
      )}
    </span>
    <span
      className={cn(
        "text-caption text-muted-foreground",
        beside && "absolute left-[62px] top-2"
      )}
    >
      {name}
    </span>
  </div>
);

const Amount = ({ className }: { className: string }) => (
  <span
    className={cn(
      "bg-primary text-primary-foreground absolute left-1/2 top-[108px] -ml-5 grid h-6 w-10 place-items-center rounded-full text-[13px] font-semibold tabular-nums transition-transform",
      MOVES,
      className
    )}
  >
    $10
  </span>
);

const Head = ({ className }: { className: string }) => (
  <svg
    viewBox="0 0 12 12"
    className={cn(
      "text-primary absolute left-[-6px] top-[-6px] size-3 fill-current transition-[translate,rotate,opacity]",
      MOVES,
      className
    )}
  >
    <path d="M1 0 12 6 1 12Z" />
  </svg>
);

/**
 * What simplifying does, with two payments as a string that hangs over you.
 * It falls, and then there is one, without you.
 */
const SimplifyPicture = () => {
  const [phase, setPhase] = useState(0);
  const simple = phase % 2 === 1;

  useEffect(() => {
    const ms = PHASES_MS[phase];
    if (!ms) return;
    const timer = setTimeout(() => setPhase(phase + 1), ms);
    return () => clearTimeout(timer);
  }, [phase]);

  return (
    <figure className="flex flex-col items-center px-4 pb-4 pt-3">
      <div aria-hidden className="relative h-[164px] w-[280px]">
        <svg
          viewBox="0 0 280 164"
          className="text-primary absolute inset-0 size-full overflow-visible"
        >
          <path
            d="M32 120 140 34 248 120"
            fill="none"
            stroke="currentColor"
            strokeWidth={2.5}
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            className={cn(
              "origin-[140px_120px] transition-transform",
              MOVES,
              simple && "scale-y-[0.01]"
            )}
          />
        </svg>
        <Head
          className={
            simple
              ? "translate-x-[140px] translate-y-[120px] opacity-0"
              : "translate-x-[113px] translate-y-[55px] rotate-[-38.5deg]"
          }
        />
        <Head
          className={
            simple
              ? "translate-x-[214px] translate-y-[120px]"
              : "translate-x-[221px] translate-y-[99px] rotate-[38.5deg]"
          }
        />
        {simple && (
          <BananaPeek
            name="loving-it"
            stays
            className="bottom-[54px] left-1/2 z-0 size-12 -translate-x-1/2"
          />
        )}
        <Amount
          className={simple ? "" : "-translate-x-[54px] -translate-y-[43px]"}
        />
        <Amount
          className={simple ? "" : "-translate-y-[43px] translate-x-[54px]"}
        />
        <Person name="Alex" emoji="🐨" className="left-0 top-24" />
        <Person
          beside
          name="You"
          emoji="🐵"
          className="left-[108px] top-2.5"
          done={simple}
        />
        <Person name="Sam" emoji="🦊" className="right-0 top-24" />
      </div>
      <figcaption className="text-callout mt-2 grid text-center">
        {[
          "Alex owes you $10, and you owe Sam $10.",
          "Alex pays Sam instead. You are out of it!",
        ].map((text, i) => (
          <span
            key={text}
            className={cn(
              "col-start-1 row-start-1 text-balance transition-opacity duration-200",
              i === Number(simple) ? "delay-200" : "opacity-0"
            )}
          >
            {text}
          </span>
        ))}
      </figcaption>
    </figure>
  );
};

export default SimplifyPicture;
