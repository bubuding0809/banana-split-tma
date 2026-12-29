import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { Empty, EmptyMedia, EmptyTitle } from "@repo/ui/components/empty";
import {
  Tile,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import { useIsSaving, useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";

interface PickerCategory {
  id: string;
  emoji: string;
  title: string;
  kind: "base" | "custom";
}

interface CategoryPickerSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Without the hidden ones, in the order to show them. */
  categories: PickerCategory[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onCreate: () => void;
  onOrganize: () => void;
}

const CategoryTile = ({
  category: { id, emoji, title, kind },
  selected,
  onSelect,
}: {
  category: PickerCategory;
  selected: boolean;
  onSelect: () => void;
}) => {
  const saveState = useSaveState(id);
  const saving = useIsSaving(id);
  return (
    <Tile
      selected={selected}
      className="bg-card"
      render={
        <button
          type="button"
          aria-pressed={selected}
          // The server refuses an expense with a category it does not know.
          disabled={saving}
          onClick={() => {
            hapticFeedback.selectionChanged.ifAvailable();
            onSelect();
          }}
        />
      }
    >
      {kind === "custom" && !saveState && <TileDot />}
      <TileMedia>{emoji}</TileMedia>
      <TileTitle>{title}</TileTitle>
      {kind === "custom" && <span className="sr-only"> (custom)</span>}
      <SaveBadge state={saveState} className="bottom-auto right-1 top-1" />
    </Tile>
  );
};

const CategoryPickerSheet = ({
  open,
  onOpenChange,
  categories,
  selectedId,
  onSelect,
  onCreate,
  onOrganize,
}: CategoryPickerSheetProps) => (
  <TelegramDrawer
    open={open}
    onOpenChange={onOpenChange}
    title="Pick a category"
  >
    <DrawerBody>
      {categories.length === 0 && (
        <Empty>
          <EmptyMedia>🙈</EmptyMedia>
          <EmptyTitle>All categories are hidden.</EmptyTitle>
        </Empty>
      )}
      <TileGrid className="px-(--page-x) pb-2 pt-0">
        {categories.map((category) => (
          <CategoryTile
            key={category.id}
            category={category}
            selected={selectedId === category.id}
            onSelect={() => {
              onSelect(category.id);
              onOpenChange(false);
            }}
          />
        ))}
        <Tile
          dashed
          render={
            <button
              type="button"
              onClick={() => {
                hapticFeedback.impactOccurred.ifAvailable("light");
                onCreate();
              }}
            />
          }
        >
          <TileMedia>
            <Plus />
          </TileMedia>
          <TileTitle>Create</TileTitle>
        </Tile>
      </TileGrid>
    </DrawerBody>
    <DrawerFooter>
      <Button
        variant="secondary"
        onClick={() => {
          hapticFeedback.impactOccurred.ifAvailable("light");
          onOrganize();
        }}
      >
        <SlidersHorizontal className="size-5" />
        Reorder or hide categories
      </Button>
    </DrawerFooter>
  </TelegramDrawer>
);

export default CategoryPickerSheet;
