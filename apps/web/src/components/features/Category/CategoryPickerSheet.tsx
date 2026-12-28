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
        {categories.map(({ id, emoji, title, kind }) => (
          <Tile
            key={id}
            selected={selectedId === id}
            className="bg-card"
            render={
              <button
                type="button"
                aria-pressed={selectedId === id}
                onClick={() => {
                  hapticFeedback.selectionChanged.ifAvailable();
                  onSelect(id);
                  onOpenChange(false);
                }}
              />
            }
          >
            {kind === "custom" && <TileDot />}
            <TileMedia>{emoji}</TileMedia>
            <TileTitle>{title}</TileTitle>
            {kind === "custom" && <span className="sr-only"> (custom)</span>}
          </Tile>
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
