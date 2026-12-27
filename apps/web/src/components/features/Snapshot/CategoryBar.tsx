import { SplitBar } from "@repo/ui/components/split-bar";
import { cn } from "@/utils/cn";

/** The rest shares one part, or the bar turns into confetti. */
export const TOP_CATEGORIES = 6;

/** By place, so the big parts of one bar never share a color. */
export const categorySeed = (index: number) => String(index + 1);

interface CategoryPart {
  title: string;
  totalInBase: number;
}

/** What the money went to, biggest first. */
const CategoryBar = ({
  categories,
  className,
}: {
  categories: readonly CategoryPart[];
  className?: string;
}) => {
  const top = categories.slice(0, TOP_CATEGORIES);
  const rest = categories
    .slice(TOP_CATEGORIES)
    .reduce((sum, { totalInBase }) => sum + totalInBase, 0);
  return (
    <SplitBar
      aria-label={
        top.length
          ? `Mostly ${top
              .slice(0, 3)
              .map(({ title }) => title)
              .join(", ")}`
          : "Nothing spent"
      }
      className={cn("h-2.5", className)}
      segments={[
        ...top.map(({ totalInBase }, index) => ({
          value: totalInBase,
          seed: categorySeed(index),
        })),
        { value: rest, tone: "muted" as const },
      ]}
    />
  );
};

export default CategoryBar;
