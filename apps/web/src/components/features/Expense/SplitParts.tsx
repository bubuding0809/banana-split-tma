import type { ReactNode } from "react";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import { SectionHeader } from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";
import { handleOf, type Person } from "@/components/form/PersonCells";

export const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

export const InvolvedHeader = ({ payer }: { payer?: Person }) => (
  <SectionHeader>
    <span>Who is involved?</span>
    {payer && <span className="truncate">{handleOf(payer)} paid</span>}
  </SectionHeader>
);

/** A running total at the bottom of the page. */
export const SummaryBar = ({
  title,
  text,
  tone,
  children,
}: {
  title: string;
  text: string;
  tone?: string;
  children?: ReactNode;
}) => (
  <FloatingBar>
    <div role="status" className={cn("flex-none whitespace-nowrap", tone)}>
      <div className="font-semibold">{title}</div>
      <div className={cn("text-footnote", !tone && "text-muted-foreground")}>
        {text}
      </div>
    </div>
    {children}
  </FloatingBar>
);
