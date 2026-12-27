import "@repo/wrapped/hand.css";
import type { ReactNode } from "react";
import { SectionHeader } from "@repo/ui/components/section";
import Banana, { type BananaName } from "@repo/wrapped/Banana";

interface BananaHeaderProps {
  /** Of the question, to name a group with it. */
  id?: string;
  banana: BananaName;
  /** What Banana asks, in its own hand. */
  children: ReactNode;
  /** At the other end, in the usual small print. */
  aside?: ReactNode;
}

/** The header of a `Section`, with Banana on the edge of the card below. */
const BananaHeader = ({ id, banana, children, aside }: BananaHeaderProps) => (
  // Before the card in the page and so behind it: Banana's feet stay hidden.
  <div className="relative">
    <Banana
      key={banana}
      name={banana}
      className="pointer-events-none absolute -bottom-2.5 left-2.5 size-14"
    />
    <SectionHeader className="items-end pl-[68px]">
      <span
        id={id}
        className="text-foreground font-[Gaegu,'Comic_Sans_MS',cursive] text-[21px]/6 font-bold"
      >
        {children}
      </span>
      {aside && <span className="tabular-nums">{aside}</span>}
    </SectionHeader>
  </div>
);

export default BananaHeader;
