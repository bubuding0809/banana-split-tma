import { Link, useNavigate } from "@tanstack/react-router";
import { hapticFeedback } from "@telegram-apps/sdk-react";
import { Plus, SlidersHorizontal } from "lucide-react";
import {
  Cell,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Skeleton } from "@repo/ui/components/skeleton";
import {
  Tile,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import { CATEGORY_TITLES } from "@/components/features/Category";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import {
  type CategoryItem,
  useCategories,
} from "../Category/pendingCategories";
import { useIsSaving, useSaveState } from "../Saving/pendingChanges";
import SaveBadge from "../Saving/SaveBadge";
import { savingRow } from "../Saving/savingRow";

const PREVIEW_ROWS = 2;
const PREVIEW_COLS = 4;
const PREVIEW_COUNT = PREVIEW_ROWS * PREVIEW_COLS;

export default function ManageCategoriesPage({ chatId }: { chatId: number }) {
  const navigate = useNavigate();
  const { data, isPending } = useCategories(chatId);

  useBackButton(() => {
    navigate({
      to: "/chat/$chatId/settings",
      params: { chatId: String(chatId) },
      search: { prevTab: "transaction" },
    });
  });

  const items = data?.items ?? [];
  const custom = items.filter((c) => c.kind === "custom");
  const base = items.filter((c) => c.kind === "base");
  const visible = items.filter((c) => !c.hidden);
  const hiddenCount = items.length - visible.length;
  const previewTiles = visible.slice(0, PREVIEW_COUNT);
  const overflowCount = Math.max(0, visible.length - PREVIEW_COUNT);
  const overflowLine =
    overflowCount > 0 && hiddenCount > 0
      ? `+ ${overflowCount} more · ${hiddenCount} hidden`
      : overflowCount > 0
        ? `+ ${overflowCount} more`
        : hiddenCount > 0
          ? `${hiddenCount} hidden`
          : null;

  return (
    <TelegramScreen>
      <Section>
        <SectionHeader>Picker preview</SectionHeader>
        <SectionContent>
          <Cell
            render={
              <Link
                to="/chat/$chatId/settings/categories/organize"
                params={{ chatId: String(chatId) }}
                search={{ title: CATEGORY_TITLES.organize }}
              />
            }
          >
            <CellMedia className="text-primary">
              <SlidersHorizontal strokeWidth={1.8} />
            </CellMedia>
            <CellContent>
              <CellTitle>Reorder &amp; hide tiles</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
          {isPending ? (
            <TileGrid className="pt-1">
              {Array.from({ length: PREVIEW_COUNT }).map((_, i) => (
                <Skeleton
                  key={i}
                  className="rounded-tile aspect-square h-auto"
                />
              ))}
            </TileGrid>
          ) : previewTiles.length > 0 ? (
            <>
              <TileGrid className="pt-1">
                {previewTiles.map((c) => (
                  <Tile key={c.id}>
                    {c.kind === "custom" && <TileDot />}
                    <TileMedia>{c.emoji}</TileMedia>
                    <TileTitle>{c.title}</TileTitle>
                  </Tile>
                ))}
              </TileGrid>
              {overflowLine ? (
                <p className="text-caption text-muted-foreground -mt-0.5 pb-3 text-center">
                  {overflowLine}
                </p>
              ) : null}
            </>
          ) : null}
        </SectionContent>
      </Section>

      <Section>
        <SectionHeader>Custom</SectionHeader>
        <SectionContent>
          <Cell
            tone="primary"
            render={<button type="button" />}
            onClick={() => {
              navigate({
                to: "/chat/$chatId/settings/categories/new",
                params: { chatId: String(chatId) },
                search: { title: CATEGORY_TITLES.create },
              });
              hapticFeedback.notificationOccurred("success");
            }}
          >
            <CellMedia>
              <Plus />
            </CellMedia>
            <CellContent>
              <CellTitle>Create custom category</CellTitle>
            </CellContent>
          </Cell>

          {isPending ? (
            <SkeletonRows count={2} />
          ) : custom.length === 0 ? (
            <Cell>
              <CellContent>
                <CellTitle>No custom categories yet</CellTitle>
                <CellDescription>
                  Tap Create custom category above to add your first one.
                </CellDescription>
              </CellContent>
            </Cell>
          ) : (
            custom.map((c) => (
              <CustomCategoryRow key={c.id} chatId={chatId} category={c} />
            ))
          )}
        </SectionContent>
      </Section>

      <Section>
        <SectionHeader>Base</SectionHeader>
        <SectionContent>
          {isPending ? (
            <SkeletonRows count={4} />
          ) : (
            base.map((c) => (
              <Cell key={c.id}>
                <CellMedia aria-hidden variant="emoji">
                  {c.emoji}
                </CellMedia>
                <CellContent>
                  <CellTitle>{c.title}</CellTitle>
                </CellContent>
              </Cell>
            ))
          )}
        </SectionContent>
      </Section>
    </TelegramScreen>
  );
}

function CustomCategoryRow({
  chatId,
  category,
}: {
  chatId: number;
  category: CategoryItem;
}) {
  const saveState = useSaveState(category.id);
  const saving = useIsSaving(category.id);
  return (
    <Cell
      className={savingRow(saveState)}
      render={
        <Link
          to="/chat/$chatId/settings/categories/$categoryId"
          params={{
            chatId: String(chatId),
            categoryId: category.id.replace(/^chat:/, ""),
          }}
          search={{ title: CATEGORY_TITLES.edit }}
          disabled={saving}
        />
      }
    >
      <CellMedia variant="emoji">
        <span className="relative">
          <span aria-hidden>{category.emoji}</span>
          <SaveBadge state={saveState} className="-bottom-1 -right-1" />
        </span>
      </CellMedia>
      <CellContent>
        <CellTitle>{category.title}</CellTitle>
      </CellContent>
      <CellChevron />
    </Cell>
  );
}

function SkeletonRows({ count }: { count: number }) {
  return Array.from({ length: count }).map((_, i) => (
    <Cell key={i}>
      <CellMedia>
        <Skeleton className="size-[30px]" />
      </CellMedia>
      <CellContent>
        <Skeleton className="my-1 w-32" />
      </CellContent>
    </Cell>
  ));
}
