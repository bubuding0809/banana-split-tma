import { useNavigate } from "@tanstack/react-router";
import { Plus, Sparkles } from "lucide-react";
import { Badge } from "@repo/ui/components/badge";
import {
  CellAction,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  CATEGORY_TITLES,
  CategoryPickerSheet,
} from "@/components/features/Category";
import { ClearableCell } from "@/components/form/FormCells";
import { useChatCategories } from "@/hooks/useChatCategories";
import { markPickerForReopen } from "./categoryPickerReopen";

interface CategoryRowProps {
  chatId: number;
  categoryId: string | null;
  /** The app chose it from the description. */
  byApp: boolean;
  onPick: (categoryId: string | null) => void;
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
}

/** A row for a `SectionContent`, with the picker it opens. */
const CategoryRow = ({
  chatId,
  categoryId,
  byApp,
  onPick,
  pickerOpen,
  onPickerOpenChange,
}: CategoryRowProps) => {
  const navigate = useNavigate();
  const { visible, resolve } = useChatCategories(chatId);
  const picked = resolve(categoryId);

  const leaveTo = (
    to:
      | "/chat/$chatId/settings/categories/organize"
      | "/chat/$chatId/settings/categories/new",
    title: string
  ) => {
    onPickerOpenChange(false);
    // The picker opens again when the user comes back.
    markPickerForReopen(chatId);
    navigate({ to, params: { chatId: String(chatId) }, search: { title } });
  };

  return (
    <>
      <ClearableCell
        tone={picked ? undefined : "primary"}
        onClick={() => onPickerOpenChange(true)}
        clearLabel="Clear category"
        onClear={picked ? () => onPick(null) : undefined}
      >
        {picked ? (
          <CellMedia aria-hidden variant="emoji">
            {picked.emoji}
          </CellMedia>
        ) : (
          <CellMedia>
            <Plus strokeWidth={1.8} />
          </CellMedia>
        )}
        <CellContent>
          <CellTitle>{picked?.title ?? "Pick a category"}</CellTitle>
        </CellContent>
        {picked && byApp && (
          <CellAction>
            <Badge variant="purple" size="label">
              <Sparkles aria-hidden className="size-[13px]" />
              Auto
            </Badge>
          </CellAction>
        )}
        {!picked && <CellChevron />}
      </ClearableCell>
      <CategoryPickerSheet
        open={pickerOpen}
        onOpenChange={onPickerOpenChange}
        categories={visible}
        selectedId={categoryId}
        onSelect={onPick}
        onCreate={() =>
          leaveTo(
            "/chat/$chatId/settings/categories/new",
            CATEGORY_TITLES.create
          )
        }
        onOrganize={() =>
          leaveTo(
            "/chat/$chatId/settings/categories/organize",
            CATEGORY_TITLES.organize
          )
        }
      />
    </>
  );
};

export default CategoryRow;
