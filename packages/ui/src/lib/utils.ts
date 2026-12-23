import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Without this, tailwind-merge reads `text-body` as a color and drops it when
// a real text color follows.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: [
        "hero",
        "title",
        "heading",
        "body",
        "callout",
        "footnote",
        "caption",
      ],
      radius: ["card", "sheet", "tile"],
    },
  },
});

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
