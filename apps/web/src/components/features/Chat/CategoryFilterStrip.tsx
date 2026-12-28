import { hapticFeedback } from "@telegram-apps/sdk-react";
import { X } from "lucide-react";
import { useLayoutEffect, useRef } from "react";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Tile } from "@repo/ui/components/tile";
import { cn } from "@repo/ui/lib/utils";

interface FilterCategory {
  id: string;
  emoji: string;
  title: string;
}

/** Finds expenses without a category. */
const UNCATEGORIZED: FilterCategory = {
  id: "none",
  emoji: "❓",
  title: "Uncategorized",
};

interface CategoryFilterStripProps {
  categories: FilterCategory[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}

const CategoryFilterStrip = ({
  categories,
  selectedIds,
  onChange,
}: CategoryFilterStripProps) => {
  const all = [UNCATEGORIZED, ...categories];
  // Picked categories go first, in the order they were picked.
  const ordered = [
    ...selectedIds.flatMap((id) => all.find((c) => c.id === id) ?? []),
    ...all.filter(({ id }) => !selectedIds.includes(id)),
  ];

  const change = (ids: string[]) => {
    hapticFeedback.selectionChanged.ifAvailable();
    onChange(ids);
  };

  // Slides every tile from its old place to its new one.
  const strip = useRef<HTMLDivElement>(null);
  const lefts = useRef(new Map<string, number>());
  useLayoutEffect(() => {
    const animate = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    strip.current
      ?.querySelectorAll<HTMLElement>("[data-category]")
      .forEach((tile) => {
        const id = tile.dataset.category ?? "";
        const from = lefts.current.get(id);
        if (animate && from !== undefined && from !== tile.offsetLeft)
          tile.animate(
            [
              { transform: `translateX(${from - tile.offsetLeft}px)` },
              { transform: "none" },
            ],
            { duration: 280, easing: "cubic-bezier(.23,1,.32,1)" }
          );
        lefts.current.set(id, tile.offsetLeft);
      });
  });

  return (
    <div className="mx-(--page-x) -mt-2 mb-3 flex items-center">
      {selectedIds.length === 0 && (
        <Badge variant="muted" size="label" className="mr-1.5">
          All
        </Badge>
      )}
      <div
        ref={strip}
        role="group"
        aria-label="Filter by category"
        className="no-scrollbar relative flex min-w-0 flex-1 gap-2 overflow-x-auto py-1.5"
      >
        {ordered.map(({ id, emoji, title }) => {
          const selected = selectedIds.includes(id);
          return (
            <Tile
              key={id}
              data-category={id}
              selected={selected}
              className={cn(
                "size-10 flex-none rounded-[12px] text-[21px] leading-none",
                !selected && "bg-transparent"
              )}
              render={
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={title}
                  onClick={() =>
                    change(
                      selected
                        ? selectedIds.filter((other) => other !== id)
                        : [...selectedIds, id]
                    )
                  }
                />
              }
            >
              {emoji}
            </Tile>
          );
        })}
      </div>
      {selectedIds.length > 0 && (
        <Button
          variant="ghost"
          size="icon"
          aria-label={`Clear ${selectedIds.length} category ${selectedIds.length === 1 ? "filter" : "filters"}`}
          onClick={() => change([])}
        >
          <X className="size-5" strokeWidth={2.4} />
        </Button>
      )}
    </div>
  );
};

export default CategoryFilterStrip;
