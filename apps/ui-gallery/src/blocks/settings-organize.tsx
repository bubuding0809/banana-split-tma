import {
  type KeyboardEvent,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  EyeIcon,
  EyeOffIcon,
  MoveIcon,
} from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { FloatingBar } from "@repo/ui/components/floating-bar";
import { Quote } from "@repo/ui/components/quote";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Tile,
  TileAction,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import { cn } from "@repo/ui/lib/utils";
import { type Point, usePointerDrag } from "./settings-drag";
import { ConfirmDialog } from "./settings-parts";
import {
  defaultOrder,
  type SettingsCategory,
  updateSettings,
  useBusy,
  useSettings,
} from "./settings-store";
import { NativeButtons, useNav } from "./shell";

type Zone = "visible" | "hidden";
const zoneOf = ({ hidden }: SettingsCategory): Zone =>
  hidden ? "hidden" : "visible";

/** Moves an item to a zone, at `index` within that zone. */
const place = (
  items: SettingsCategory[],
  id: string,
  zone: Zone,
  index: number
) => {
  const item = items.find((other) => other.id === id);
  if (!item) return items;
  const rest = items.filter((other) => other.id !== id);
  const same = rest.filter((other) => zoneOf(other) === zone);
  const others = rest.filter((other) => zoneOf(other) !== zone);
  same.splice(index, 0, { ...item, hidden: zone === "hidden" });
  return zone === "hidden" ? [...others, ...same] : [...same, ...others];
};
const signature = (items: SettingsCategory[]) =>
  items.map(({ id, hidden }) => `${id}:${hidden}`).join();

/** Index of the slot under a point, or null outside the grid. */
const slotAt = (grid: HTMLElement, { x, y }: Point) => {
  const rect = grid.getBoundingClientRect();
  if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom)
    return null;
  // From the grid's own layout, not the tiles', which may still be sliding.
  const style = getComputedStyle(grid);
  const columns = style.gridTemplateColumns.split(" ").map(parseFloat);
  const gap = parseFloat(style.columnGap);
  const step = (columns[0] ?? 1) + gap;
  const column = Math.floor(
    (x - rect.left - parseFloat(style.paddingLeft) + gap / 2) / step
  );
  const row = Math.floor(
    (y - rect.top - parseFloat(style.paddingTop) + gap / 2) / step
  );
  return (
    Math.max(0, row) * columns.length +
    Math.min(columns.length - 1, Math.max(0, column))
  );
};

const ARROWS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -4,
  ArrowDown: 4,
};

const Face = ({ item }: { item: SettingsCategory }) => (
  <>
    {item.custom && <TileDot />}
    <TileMedia className={cn(item.hidden && "grayscale")}>
      {item.emoji}
    </TileMedia>
    <TileTitle>{item.title}</TileTitle>
  </>
);

export const Organize = () => {
  const { back } = useNav();
  const { categories: saved, customOrder } = useSettings();
  const [busy, run] = useBusy();
  const [items, setItems] = useState(saved);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [asking, setAsking] = useState<"reset" | "discard" | null>(null);
  // Drag events can arrive faster than renders.
  const latest = useRef(items);
  const beforeDrag = useRef(items);
  const grids = useRef<Record<Zone, HTMLDivElement | null>>({
    visible: null,
    hidden: null,
  });
  const tiles = useRef(new Map<string, HTMLElement>());
  const spots = useRef(new Map<string, { zone: Zone; x: number; y: number }>());
  const refocusEye = useRef<string | null>(null);

  const change = (next: SettingsCategory[]) => {
    if (signature(next) === signature(latest.current)) return;
    latest.current = next;
    setItems(next);
  };

  const { dragging, ghostRef, start, wasDragged } = usePointerDrag<Zone>({
    onStart: () => {
      beforeDrag.current = latest.current;
      setSelectedId(null);
    },
    onMove: (id, point) => {
      for (const zone of ["visible", "hidden"] as const) {
        const grid = grids.current[zone];
        const slot = grid && slotAt(grid, point);
        if (slot === null) continue;
        const count = latest.current.filter(
          (item) => zoneOf(item) === zone && item.id !== id
        ).length;
        change(place(latest.current, id, zone, Math.min(count, slot)));
        return;
      }
    },
    onCancel: () => change(beforeDrag.current),
  });

  const zones: Record<Zone, SettingsCategory[]> = {
    visible: items.filter(({ hidden }) => !hidden),
    hidden: items.filter(({ hidden }) => hidden),
  };
  const dirty = signature(items) !== signature(saved);
  const selected = items.find(({ id }) => id === selectedId);
  const siblings = selected ? zones[zoneOf(selected)] : [];
  const position = selected ? siblings.indexOf(selected) : -1;
  const lifted = items.find(({ id }) => id === dragging?.id);

  // The shell owns the Back button and has no "before leaving" hook.
  useEffect(() => {
    if (!dirty) return;
    const guard = (event: MouseEvent) => {
      if (
        event.target instanceof Element &&
        event.target.closest('[data-screen] > header [aria-label="Back"]')
      ) {
        event.stopPropagation();
        setAsking("discard");
      }
    };
    addEventListener("click", guard, true);
    return () => removeEventListener("click", guard, true);
  }, [dirty]);

  // Slide tiles from their old spot to the new one.
  useLayoutEffect(() => {
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, { zone: Zone; x: number; y: number }>();
    for (const item of items) {
      const el = tiles.current.get(item.id);
      if (!el) continue;
      const spot = { zone: zoneOf(item), x: el.offsetLeft, y: el.offsetTop };
      const old = spots.current.get(item.id);
      next.set(item.id, spot);
      if (still || old?.zone !== spot.zone) continue;
      if (old.x === spot.x && old.y === spot.y) continue;
      el.animate(
        [
          {
            transform: `translate(${old.x - spot.x}px, ${old.y - spot.y}px)`,
          },
          { transform: "none" },
        ],
        { duration: 260, easing: "cubic-bezier(.32,.72,0,1)" }
      );
    }
    spots.current = next;
    if (refocusEye.current) {
      tiles.current
        .get(refocusEye.current)
        ?.querySelector<HTMLElement>("[data-eye]")
        ?.focus({ preventScroll: true });
      refocusEye.current = null;
    }
  }, [items]);

  const toggle = (item: SettingsCategory) => {
    if (wasDragged()) return;
    // The tile remounts in the other grid, which would drop keyboard focus.
    if (tiles.current.get(item.id)?.contains(document.activeElement))
      refocusEye.current = item.id;
    const zone = item.hidden ? "visible" : "hidden";
    change(place(latest.current, item.id, zone, latest.current.length));
  };
  const step = (item: SettingsCategory, by: number) => {
    const zone = zoneOf(item);
    const index = zones[zone].findIndex(({ id }) => id === item.id) + by;
    if (index >= 0 && index < zones[zone].length)
      change(place(latest.current, item.id, zone, index));
  };
  const onTileKeyDown = (event: KeyboardEvent, item: SettingsCategory) => {
    const by = ARROWS[event.key];
    if (!by) return;
    event.preventDefault();
    step(item, by);
  };

  const renderZone = (zone: Zone, empty: string) => {
    const isTarget = lifted && dragging?.from !== zone;
    const isOver = isTarget && zoneOf(lifted) === zone;
    return (
      <SectionContent>
        <TileGrid
          ref={(el) => {
            grids.current[zone] = el;
          }}
          className={cn(
            "rounded-card relative min-h-[108px] ring-2 ring-inset ring-transparent transition-shadow",
            isTarget && "ring-primary/45",
            isOver && "ring-primary bg-primary/10"
          )}
        >
          {zones[zone].map((item, index, { length }) => {
            const isSelected = item.id === selectedId;
            const isLifted = item.id === lifted?.id;
            return (
              <Tile
                key={item.id}
                ref={(el: HTMLDivElement | null) => {
                  if (el) tiles.current.set(item.id, el);
                  else tiles.current.delete(item.id);
                }}
                selected={isSelected}
                className={cn(
                  "cursor-grab touch-pan-y select-none [-webkit-touch-callout:none]",
                  isLifted && "opacity-30"
                )}
                onPointerDown={(event) => {
                  if (!busy) start(event, item.id, zone);
                }}
                onContextMenu={(event) => event.preventDefault()}
              >
                <button
                  type="button"
                  aria-label={`${item.title}, ${index + 1} of ${length}, ${zone}. Use arrow keys to move.`}
                  aria-pressed={isSelected}
                  className={cn(
                    "focus-visible:ring-primary/60 absolute inset-0 flex cursor-[inherit] flex-col items-center justify-center gap-1 rounded-[18px] outline-none focus-visible:ring-[3px]",
                    item.hidden && "opacity-50"
                  )}
                  onClick={() => {
                    if (!wasDragged())
                      setSelectedId(isSelected ? null : item.id);
                  }}
                  onKeyDown={(event) => onTileKeyDown(event, item)}
                >
                  <Face item={item} />
                </button>
                <TileAction
                  data-eye
                  aria-label={
                    item.hidden ? `Show ${item.title}` : `Hide ${item.title}`
                  }
                  className={cn(
                    item.hidden && "bg-primary text-primary-foreground"
                  )}
                  onClick={() => toggle(item)}
                >
                  {item.hidden ? <EyeOffIcon /> : <EyeIcon />}
                </TileAction>
              </Tile>
            );
          })}
          {zones[zone].length === 0 && (
            <p className="text-callout text-muted-foreground col-span-full self-center px-5 text-center">
              {empty}
            </p>
          )}
        </TileGrid>
      </SectionContent>
    );
  };

  return (
    <div className={cn(selected && "pb-[72px]")}>
      <p className="text-callout text-muted-foreground mx-8 mb-5">
        This grid pops up when you add an expense. Move the ones your chat uses
        most to the top; the rest can hide out of the way.
      </p>
      {zones.visible.length === 0 && (
        <Quote variant="destructive" className="mx-(--page-x) mb-5">
          All tiles are hidden — the picker will be empty.
        </Quote>
      )}
      <Section>
        <SectionHeader>
          <span>Visible</span>
          <span className="tabular-nums">
            {zones.visible.length} / {items.length}
          </span>
        </SectionHeader>
        {renderZone("visible", "Drag a tile here to show it in the picker.")}
      </Section>
      <div className="text-caption text-muted-foreground mx-(--page-x) -mt-1.5 mb-[18px] flex flex-wrap justify-center gap-x-5 gap-y-1">
        <span className="flex items-center gap-1.5">
          <MoveIcon aria-hidden className="size-[15px]" />
          Drag to move
        </span>
        <span className="flex items-center gap-1.5">
          <EyeIcon aria-hidden className="size-[15px]" />
          Tap eye to hide / show
        </span>
      </div>
      <Section>
        <SectionHeader>
          <span>Hidden</span>
          <span className="tabular-nums">{zones.hidden.length} hidden</span>
        </SectionHeader>
        {renderZone(
          "hidden",
          "Drag a tile here (or tap its eye) to hide it from the picker."
        )}
      </Section>

      {dragging &&
        lifted &&
        createPortal(
          <div
            ref={ghostRef}
            aria-hidden
            className="pointer-events-none fixed left-0 top-0 z-50"
          >
            <Tile
              className="bg-muted -translate-x-1/2 -translate-y-1/2 scale-110 shadow-2xl"
              style={{ width: dragging.width }}
            >
              <Face item={lifted} />
            </Tile>
          </div>,
          document.body
        )}
      {selected && !dragging && (
        <FloatingBar
          role="group"
          aria-label={`Move ${selected.title}`}
          className="px-1.5 [--floating-bar-bottom:64px]"
        >
          <Button
            variant="ghost"
            size="icon"
            aria-label="Move earlier"
            disabled={position === 0}
            onClick={() => step(selected, -1)}
          >
            <ArrowLeftIcon className="size-[22px]" />
          </Button>
          <span
            aria-live="polite"
            className="text-callout min-w-0 flex-1 text-center font-semibold"
          >
            {selected.title}
            <span className="text-caption text-muted-foreground block font-normal">
              {position + 1} of {siblings.length}
            </span>
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Move later"
            disabled={position === siblings.length - 1}
            onClick={() => step(selected, 1)}
          >
            <ArrowRightIcon className="size-[22px]" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={selected.hidden ? "Show in picker" : "Hide from picker"}
            onClick={() => toggle(selected)}
          >
            {selected.hidden ? (
              <EyeIcon className="size-[22px]" />
            ) : (
              <EyeOffIcon className="size-[22px]" />
            )}
          </Button>
        </FloatingBar>
      )}
      <ConfirmDialog
        open={asking === "reset"}
        onOpenChange={(open) => !open && setAsking(null)}
        destructive
        title="Reset to defaults?"
        description={
          dirty
            ? "Custom order and hidden tiles will be cleared, and this also discards your unsaved changes."
            : "Custom order and hidden tiles will be cleared."
        }
        action="Reset"
        onConfirm={() => {
          const categories = defaultOrder(saved);
          updateSettings({ categories, customOrder: false });
          change(categories);
          setSelectedId(null);
        }}
      />
      <ConfirmDialog
        open={asking === "discard"}
        onOpenChange={(open) => !open && setAsking(null)}
        destructive
        title="Discard changes?"
        description="Your new order hasn't been saved."
        action="Discard"
        onConfirm={back}
      />
      <NativeButtons>
        {customOrder && (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setAsking("reset")}
          >
            Reset
          </Button>
        )}
        <Button
          disabled={!dirty}
          loading={busy}
          onClick={() =>
            run(() => {
              updateSettings({
                categories: latest.current,
                customOrder: true,
              });
              back();
            })
          }
        >
          Save
        </Button>
      </NativeButtons>
    </div>
  );
};
