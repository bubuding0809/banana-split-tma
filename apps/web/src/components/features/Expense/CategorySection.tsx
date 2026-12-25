import { useNavigate } from "@tanstack/react-router";
import { Plus } from "lucide-react";
import {
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  CATEGORY_TITLES,
  CategoryPickerSheet,
} from "@/components/features/Category";
import { ClearableCell } from "@/components/form/FormCells";
import { useChatCategories } from "@/hooks/useChatCategories";
import { markPickerForReopen } from "./categoryPickerReopen";

interface CategorySectionProps {
  chatId: number;
  categoryId: string | null;
  onPick: (categoryId: string | null) => void;
  pickerOpen: boolean;
  onPickerOpenChange: (open: boolean) => void;
}

const CategorySection = ({
  chatId,
  categoryId,
  onPick,
  pickerOpen,
  onPickerOpenChange,
}: CategorySectionProps) => {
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
    <Section>
      <SectionHeader>Category</SectionHeader>
      <SectionContent>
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
          {!picked && <CellChevron />}
        </ClearableCell>
      </SectionContent>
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
    </Section>
  );
};

export default CategorySection;
