import type { ComponentProps, ElementType } from "react";

/** Base UI allows a function for `className`. `cn()` needs a string. */
export type PartProps<T extends ElementType> = Omit<
  ComponentProps<T>,
  "className"
> & { className?: string };
