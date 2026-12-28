import { useEffect, useMemo, useRef, useState } from "react";
import {
  hapticFeedback,
  mainButton,
  secondaryButton,
} from "@telegram-apps/sdk-react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Eye, EyeOff, Move } from "lucide-react";
import { Quote } from "@repo/ui/components/quote";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  Tile,
  TileAction,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import { cn } from "@repo/ui/lib/utils";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { trpc } from "@/utils/trpc";

interface OrganizeItem {
  categoryKey: string;
  emoji: string;
  title: string;
  kind: "base" | "custom";
  sortOrder: number;
  hidden: boolean;
}

const ZONE_VISIBLE_ID = "zone:visible";
const ZONE_HIDDEN_ID = "zone:hidden";

function DroppableZone({
  id,
  isTargetZone,
  children,
}: {
  id: string;
  /**
   * True when a drag is in flight AND this zone is a valid cross-zone
   * target (i.e., the tile's source zone is the OTHER one). Source zone
   * stays neutral because dropping into your own zone is just reorder.
   */
  isTargetZone: boolean;
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <SectionContent>
      <TileGrid
        ref={setNodeRef}
        className={cn(
          "rounded-card min-h-[108px] ring-2 ring-inset ring-transparent transition-[box-shadow,background-color] duration-200",
          isTargetZone && "ring-primary/45",
          isTargetZone && isOver && "ring-primary bg-primary/10"
        )}
      >
        {children}
      </TileGrid>
    </SectionContent>
  );
}

function IdleEmptyLabel({ text }: { text: string }) {
  return (
    <p className="text-callout text-muted-foreground col-span-full self-center px-5 text-center">
      {text}
    </p>
  );
}

/**
 * Rendered inside the target zone while dragging. Shows a ghost of the
 * dragged tile where it will land (append to end of zone on empty-area
 * drop).
 */
function DropPlaceholder({ emoji }: { emoji: string }) {
  return (
    <Tile dashed>
      <TileMedia className="opacity-40 grayscale">{emoji}</TileMedia>
      <TileTitle>Drop here</TileTitle>
    </Tile>
  );
}

function TileFace({ item, dim }: { item: OrganizeItem; dim?: boolean }) {
  return (
    <>
      {item.kind === "custom" && <TileDot />}
      <TileMedia className={cn(dim && "opacity-50 grayscale")}>
        {item.emoji}
      </TileMedia>
      <TileTitle className={cn(dim && "opacity-50")}>{item.title}</TileTitle>
    </>
  );
}

function SortableTile({
  item,
  onToggleHide,
}: {
  item: OrganizeItem;
  onToggleHide: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.categoryKey });

  // While the source tile is being dragged, fade it down to a placeholder
  // outline — the real visual follows the cursor via the DragOverlay below.
  // Append our own opacity transition to dnd-kit's transform-only one so the
  // fade is visually continuous with the overlay hand-off.
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: [transition, "opacity 160ms cubic-bezier(0.23,1,0.32,1)"]
      .filter(Boolean)
      .join(", "),
    opacity: isDragging ? 0.3 : 1,
  };

  return (
    <Tile
      ref={setNodeRef}
      style={style}
      className="cursor-grab select-none [-webkit-touch-callout:none]"
      {...attributes}
      {...listeners}
    >
      <TileFace item={item} dim={item.hidden} />
      <TileAction
        aria-label={item.hidden ? "Show category" : "Hide category"}
        className={cn(item.hidden && "bg-primary text-primary-foreground")}
        onClick={(e) => {
          e.stopPropagation();
          onToggleHide();
        }}
        onPointerDown={(e) => e.stopPropagation()}
        // Enter and Space on the tile start a drag.
        onKeyDown={(e) => e.stopPropagation()}
      >
        {item.hidden ? <EyeOff /> : <Eye />}
      </TileAction>
    </Tile>
  );
}

export default function OrganizeCategoriesPage({ chatId }: { chatId: number }) {
  const navigate = useNavigate();
  const router = useRouter();
  const { data } = trpc.category.listByChat.useQuery({ chatId });

  // Return the user to wherever they came from — Settings if they entered
  // from the "Customize picker" card, or the Add/Edit expense form if they
  // tapped the contextual link inside the picker. Falls back to Settings
  // if history is empty (e.g. deep-linked directly to Organize).
  const leaveOrganize = () => {
    if (window.history.length > 1) {
      router.history.back();
    } else {
      navigate({
        to: "/chat/$chatId/settings",
        params: { chatId: String(chatId) },
        search: { prevTab: "transaction" },
      });
    }
  };

  const initial = useMemo<OrganizeItem[]>(() => {
    if (!data) return [];
    return data.items
      .slice()
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .map((it) => ({
        categoryKey: it.id,
        emoji: it.emoji,
        title: it.title,
        kind: it.kind,
        sortOrder: it.sortOrder,
        hidden: it.hidden,
      }));
  }, [data]);

  const [items, setItems] = useState<OrganizeItem[]>([]);
  useEffect(() => {
    setItems(initial);
  }, [initial]);

  // Track the currently-dragged tile so the DragOverlay can render a
  // clone of it that floats above everything and follows the cursor.
  // Without this, the source tile's CSS transform alone was getting
  // clipped behind layout when dragged across zones on narrow viewports.
  const [activeId, setActiveId] = useState<string | null>(null);
  const activeItem = activeId
    ? (items.find((i) => i.categoryKey === activeId) ?? null)
    : null;

  const visible = items.filter((i) => !i.hidden);
  const hidden = items.filter((i) => i.hidden);

  const utils = trpc.useUtils();
  const { show, dismiss } = useSnackbar();
  const [error, setError] = useState<{ message: string } | null>(null);
  const [asking, setAsking] = useState<"reset" | "discard" | null>(null);
  // Shows the error, and takes it away when it is cleared or the page closes.
  useEffect(() => {
    if (!error) return;
    const id = show({ title: "Error", description: error.message });
    return () => dismiss(id);
  }, [error, show, dismiss]);
  const setOrderingMut = trpc.category.setOrdering.useMutation({
    onSuccess: () => utils.category.listByChat.invalidate({ chatId }),
    onError: (e) => {
      // Most likely: a concurrent member deleted a custom category the draft
      // still references. Re-invalidate to surface the fresh data.
      setError({ message: e.message || "Couldn't save changes. Try again." });
      utils.category.listByChat.invalidate({ chatId });
    },
  });
  const resetOrderingMut = trpc.category.resetOrdering.useMutation({
    onSuccess: () => utils.category.listByChat.invalidate({ chatId }),
    onError: (e) => {
      setError({ message: e.message || "Couldn't reset. Try again." });
      utils.category.listByChat.invalidate({ chatId });
    },
  });

  const isDirty = useMemo(() => {
    if (initial.length !== items.length) return true;
    for (let i = 0; i < initial.length; i++) {
      const a = initial[i]!;
      const b = items[i]!;
      if (
        a.categoryKey !== b.categoryKey ||
        a.sortOrder !== b.sortOrder ||
        a.hidden !== b.hidden
      ) {
        return true;
      }
    }
    return false;
  }, [initial, items]);

  const onSave = () => {
    // Telegram's buttons stay tappable behind the dialog.
    if (asking) return;
    setOrderingMut.mutate(
      {
        chatId,
        items: items.map((it) => ({
          categoryKey: it.categoryKey,
          sortOrder: it.sortOrder,
          hidden: it.hidden,
        })),
      },
      {
        onSuccess: () => leaveOrganize(),
      }
    );
  };

  const onReset = () => {
    if (!asking) setAsking("reset");
  };

  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;
  const onResetRef = useRef(onReset);
  onResetRef.current = onReset;

  useEffect(() => {
    mainButton.mount();
    mainButton.setParams({ text: "Save", isVisible: true });
    const off = mainButton.onClick(() => onSaveRef.current());
    return () => {
      off();
      mainButton.setParams({
        isVisible: false,
        isEnabled: true,
        isLoaderVisible: false,
      });
    };
  }, []);

  useEffect(() => {
    mainButton.setParams({
      isEnabled: isDirty && !setOrderingMut.isPending,
      isLoaderVisible: setOrderingMut.isPending,
    });
  }, [isDirty, setOrderingMut.isPending]);

  useEffect(() => {
    secondaryButton.mount();
    secondaryButton.setParams({
      text: "Reset",
      isVisible: true,
    });
    const off = secondaryButton.onClick(() => onResetRef.current());
    return () => {
      off();
      secondaryButton.setParams({
        isVisible: false,
        isEnabled: true,
        isLoaderVisible: false,
      });
    };
  }, []);

  useEffect(() => {
    secondaryButton.setParams({
      isEnabled:
        !resetOrderingMut.isPending &&
        !setOrderingMut.isPending &&
        data?.hasCustomOrder === true,
      isLoaderVisible: resetOrderingMut.isPending,
    });
  }, [
    resetOrderingMut.isPending,
    setOrderingMut.isPending,
    data?.hasCustomOrder,
  ]);

  // Split mouse + touch sensors so each platform gets its idiomatic
  // activation rule. A single PointerSensor forced us to pick one or the
  // other: `delay` works for touch (prevents scroll→drag) but never
  // triggers on desktop where users click-and-drag immediately; `distance`
  // works for desktop but makes touch scrolls accidentally start drags.
  const sensors = useSensors(
    useSensor(MouseSensor, {
      activationConstraint: { distance: 8 },
    }),
    useSensor(TouchSensor, {
      activationConstraint: { delay: 180, tolerance: 8 },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // Collision detection: prefer pointerWithin so the cursor's exact
  // position decides the target. Fall back to rectIntersection when the
  // pointer is outside any droppable — handles the "drop on empty zone
  // area" case where no tile is under the cursor.
  const collisionDetection: CollisionDetection = (args) => {
    const pointerCollisions = pointerWithin(args);
    if (pointerCollisions.length > 0) return pointerCollisions;
    return rectIntersection(args);
  };

  const onDragStart = (e: DragStartEvent) => {
    // Soft "lift" thump when the tile detaches from the grid.
    try {
      hapticFeedback.impactOccurred("light");
    } catch {
      // hapticFeedback can throw in non-TMA dev contexts — swallow.
    }
    setActiveId(String(e.active.id));
  };

  const onDragEnd = (e: DragEndEvent) => {
    setActiveId(null);
    const { active, over } = e;
    if (!over) return;
    if (active.id === over.id) return;

    // Solid "land" thump when a valid drop actually changed state.
    try {
      hapticFeedback.impactOccurred("medium");
    } catch {
      // non-TMA; swallow.
    }

    const activeKey = String(active.id);
    const overKey = String(over.id);

    setItems((prev) => {
      const activeIdx = prev.findIndex((p) => p.categoryKey === activeKey);
      if (activeIdx < 0) return prev;
      const activeItem = prev[activeIdx]!;

      // CASE 1: dropped on a zone container (empty space in that zone) —
      // append the active tile to the end of that zone.
      if (overKey === ZONE_VISIBLE_ID || overKey === ZONE_HIDDEN_ID) {
        const targetHidden = overKey === ZONE_HIDDEN_ID;
        const rest = prev.filter((p) => p.categoryKey !== activeKey);
        const sameZone: OrganizeItem[] = [];
        const otherZone: OrganizeItem[] = [];
        for (const it of rest) {
          if (it.hidden === targetHidden) sameZone.push(it);
          else otherZone.push(it);
        }
        const moved = { ...activeItem, hidden: targetHidden };
        const next = targetHidden
          ? [...otherZone, ...sameZone, moved]
          : [...sameZone, moved, ...otherZone];
        return next.map((it, idx) => ({ ...it, sortOrder: idx }));
      }

      // CASE 2: dropped on another tile — cross-zone or same-zone reorder.
      const overIdx = prev.findIndex((p) => p.categoryKey === overKey);
      if (overIdx < 0) return prev;
      const overItem = prev[overIdx]!;

      const shouldFlipHidden = activeItem.hidden !== overItem.hidden;

      let next = arrayMove(prev, activeIdx, overIdx);
      if (shouldFlipHidden) {
        next = next.map((it) =>
          it.categoryKey === activeKey ? { ...it, hidden: overItem.hidden } : it
        );
      }
      return next.map((it, idx) => ({ ...it, sortOrder: idx }));
    });
  };

  const toggleHide = (categoryKey: string) => {
    // Telegram-native "tick" for toggling a setting in/out of the picker.
    try {
      hapticFeedback.selectionChanged();
    } catch {
      // non-TMA; swallow.
    }
    setItems((prev) => {
      const target = prev.find((p) => p.categoryKey === categoryKey);
      if (!target) return prev;
      const nextHidden = !target.hidden;

      // Remove the target; drop it at the end of its new zone so the user
      // sees it land somewhere predictable rather than staying in place
      // with only its badge changing.
      const rest = prev.filter((p) => p.categoryKey !== categoryKey);
      const sameZoneFirst: OrganizeItem[] = [];
      const sameZoneSecond: OrganizeItem[] = [];
      for (const it of rest) {
        if (it.hidden === nextHidden) sameZoneFirst.push(it);
        else sameZoneSecond.push(it);
      }

      const moved = { ...target, hidden: nextHidden };
      const zoneOrder = nextHidden
        ? [...sameZoneSecond, ...sameZoneFirst, moved]
        : [...sameZoneFirst, moved, ...sameZoneSecond];

      return zoneOrder.map((it, idx) => ({ ...it, sortOrder: idx }));
    });
  };

  useBackButton(() => {
    if (isDirty) setAsking("discard");
    else leaveOrganize();
  });

  return (
    <TelegramScreen>
      <p className="text-callout text-muted-foreground mx-8 mb-5">
        This grid pops up when you add an expense. Move the ones your chat uses
        most to the top; the rest can hide out of the way.
      </p>

      {data && items.length > 0 && visible.length === 0 && (
        <Quote variant="destructive" className="mx-(--page-x) mb-5">
          All tiles are hidden — the picker will be empty.
        </Quote>
      )}

      <DndContext
        sensors={sensors}
        collisionDetection={collisionDetection}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        onDragCancel={() => setActiveId(null)}
      >
        <Section>
          <SectionHeader>
            <span>Visible</span>
            <span className="tabular-nums">
              {visible.length} / {items.length}
            </span>
          </SectionHeader>
          <SortableContext
            items={visible.map((v) => v.categoryKey)}
            strategy={rectSortingStrategy}
          >
            <DroppableZone
              id={ZONE_VISIBLE_ID}
              isTargetZone={activeItem?.hidden === true}
            >
              {visible.map((it) => (
                <SortableTile
                  key={it.categoryKey}
                  item={it}
                  onToggleHide={() => toggleHide(it.categoryKey)}
                />
              ))}
              {activeItem?.hidden === true && (
                <DropPlaceholder emoji={activeItem.emoji} />
              )}
              {visible.length === 0 && activeItem?.hidden !== true && (
                <IdleEmptyLabel text="Drag a tile here to show it in the picker." />
              )}
            </DroppableZone>
          </SortableContext>
        </Section>

        <div className="text-caption text-muted-foreground mx-(--page-x) -mt-1.5 mb-[18px] flex flex-wrap justify-center gap-x-5 gap-y-1">
          <span className="flex items-center gap-1.5">
            <Move aria-hidden className="size-[15px]" />
            Drag to move
          </span>
          <span className="flex items-center gap-1.5">
            <Eye aria-hidden className="size-[15px]" />
            Tap eye to hide / show
          </span>
        </div>

        <Section>
          <SectionHeader>
            <span>Hidden</span>
            <span className="tabular-nums">{hidden.length} hidden</span>
          </SectionHeader>
          <SortableContext
            items={hidden.map((v) => v.categoryKey)}
            strategy={rectSortingStrategy}
          >
            <DroppableZone
              id={ZONE_HIDDEN_ID}
              isTargetZone={activeItem?.hidden === false}
            >
              {hidden.map((it) => (
                <SortableTile
                  key={it.categoryKey}
                  item={it}
                  onToggleHide={() => toggleHide(it.categoryKey)}
                />
              ))}
              {activeItem?.hidden === false && (
                <DropPlaceholder emoji={activeItem.emoji} />
              )}
              {hidden.length === 0 && activeItem?.hidden !== false && (
                <IdleEmptyLabel text="Drag a tile here (or tap its eye) to hide it from the picker." />
              )}
            </DroppableZone>
          </SortableContext>
        </Section>

        {/* Detached clone that follows the cursor during drag. It must stay
            outside the sections, which clip. dropAnimation={null} skips the
            default settle-back animation since our state update moves the
            tile to its final resting position immediately. */}
        <DragOverlay dropAnimation={null}>
          {activeItem ? (
            <Tile className="bg-muted scale-110 cursor-grabbing shadow-2xl">
              <TileFace item={activeItem} />
            </Tile>
          ) : null}
        </DragOverlay>
      </DndContext>

      <ConfirmDialog
        open={asking === "reset"}
        onOpenChange={(open) => !open && setAsking(null)}
        title="Reset to defaults?"
        description={
          isDirty
            ? "Custom order and hidden tiles will be cleared, and this also discards your unsaved changes."
            : "Custom order and hidden tiles will be cleared."
        }
        action="Reset"
        destructive
        // Stay on the page; the listByChat invalidate in the mutation's
        // onSuccess triggers a refetch that rewrites `initial` -> `items`
        // with the post-reset default order.
        onConfirm={() => resetOrderingMut.mutate({ chatId })}
      />
      <ConfirmDialog
        open={asking === "discard"}
        onOpenChange={(open) => !open && setAsking(null)}
        title="Discard changes?"
        action="Discard"
        destructive
        onConfirm={leaveOrganize}
      />
    </TelegramScreen>
  );
}
