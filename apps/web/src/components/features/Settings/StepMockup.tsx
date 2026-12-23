import type { ReactNode } from "react";
import { SectionContent } from "@repo/ui/components/section";
import { cn } from "@repo/ui/lib/utils";

interface StepMockupProps {
  className?: string;
  children: ReactNode;
}

/** A small picture of some UI under a timeline step. Not usable. */
export const StepMockup = ({ className, children }: StepMockupProps) => (
  <SectionContent
    aria-hidden
    className={cn("text-caption rounded-tile mt-2 p-2.5", className)}
  >
    {children}
  </SectionContent>
);

export const StepMockupNote = ({ children }: { children: ReactNode }) => (
  <span className="text-muted-foreground block text-[11px] leading-[14px]">
    {children}
  </span>
);
