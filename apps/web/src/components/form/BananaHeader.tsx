import "@repo/wrapped/hand.css";
import { type ReactNode, useEffect, useRef } from "react";
import { SectionHeader } from "@repo/ui/components/section";
import Banana, { type BananaName } from "@repo/wrapped/Banana";

interface BananaHeaderProps {
  /** Of the question, to name a group with it. */
  id?: string;
  /** Null while Banana sits somewhere else on the page. Its seat stays free. */
  banana: BananaName | null;
  /** What Banana asks, in its own hand. */
  children?: ReactNode;
  /** At the other end, in the usual small print. */
  aside?: ReactNode;
  /** What is wrong below. Banana holds it up on a tag, in place of the rest. */
  error?: string | false | null;
  errorId?: string;
  /** Something nice to say about a choice below, on the same tag. */
  remark?: { text: string; id: number };
  /** How often the user tried to go on. Each time shows the tag again. */
  tries?: number;
}

/** The header of a `Section`, with Banana on the edge of the card below. */
const BananaHeader = ({
  id,
  banana,
  children,
  aside,
  error,
  errorId,
  remark,
  tries = 0,
}: BananaHeaderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const shown = useRef(error);
  useEffect(() => {
    shown.current = error;
  });
  // Only on a try: not while someone types further down.
  useEffect(() => {
    if (tries > 0 && shown.current)
      ref.current?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
  }, [tries]);
  const tag = error || remark?.text;
  const name = error ? "questioning" : banana;

  return (
    // Before the card in the page and so behind it: Banana's feet stay hidden.
    <div ref={ref} className="relative scroll-mt-28">
      {name && (
        <Banana
          key={name}
          name={name}
          className="pointer-events-none absolute -bottom-2.5 left-2.5 size-14"
        />
      )}
      <SectionHeader className="text-foreground items-end pl-[68px]">
        <span
          id={id}
          className={
            tag
              ? "sr-only"
              : "font-[Gaegu,'Comic_Sans_MS',cursive] text-[21px]/6 font-bold"
          }
        >
          {children}
        </span>
        {tag ? (
          <span
            key={error ? `error-${tries}` : `remark-${remark?.id}`}
            id={errorId}
            role={error ? "alert" : "status"}
            className="motion-safe:animate-tag before:rounded-xs relative -mt-1.5 ml-1 w-fit text-balance rounded-[14px] bg-[#ffe135] px-3 py-[3px] font-[Gaegu,'Comic_Sans_MS',cursive] text-[20px]/6 font-bold text-[#1c1606] before:absolute before:-left-1 before:bottom-2.5 before:size-3 before:rotate-45 before:bg-[#ffe135]"
            // A picker is still closing over a remark.
            style={{ animationDelay: error ? undefined : "0.2s" }}
          >
            {tag}
          </span>
        ) : (
          aside && (
            <span className="text-section-label tabular-nums">{aside}</span>
          )
        )}
      </SectionHeader>
    </div>
  );
};

export default BananaHeader;
