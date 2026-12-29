import { useEffect, useId, useRef, useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import {
  hapticFeedback,
  mainButton,
  secondaryButton,
  themeParams,
  useSignal,
} from "@telegram-apps/sdk-react";
import EmojiPicker, { EmojiStyle, Theme } from "emoji-picker-react";
import { Cell } from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import ConfirmDialog from "@/components/telegram/ConfirmDialog";
import TelegramScreen from "@/components/telegram/TelegramScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { suggestEmojiForTitle } from "@/utils/suggestEmoji";
import {
  type CategoryValues,
  useCategories,
} from "../Category/pendingCategories";
import {
  addCategoryDraftKey,
  editCategoryDraftKey,
  useSaveCategory,
} from "../Category/useSaveCategory";
import { useFailedDraft } from "../Saving/useFailedDraft";

interface Props {
  chatId: number;
  categoryId?: string; // bare uuid when editing
  /** The ID of a new one that could not be saved, to try again. */
  retry?: string;
}

// Matches the backend's createChatCategory / updateChatCategory zod max —
// keep them in sync. Tightened from 24 → 16 because the picker tiles
// render labels at 13px on ~80px tiles, and anything longer than
// ~16 chars truncates to ellipsis.
const TITLE_MAX_LENGTH = 16;

export default function EditChatCategoryPage({
  chatId,
  categoryId,
  retry,
}: Props) {
  const isEdit = !!categoryId;
  const navigate = useNavigate();
  const router = useRouter();
  const { create, update, remove } = useSaveCategory(chatId);
  const draft = useFailedDraft<CategoryValues>(
    categoryId
      ? editCategoryDraftKey(categoryId)
      : addCategoryDraftKey(chatId, retry)
  );
  const tDestructiveTextColor = useSignal(themeParams.destructiveTextColor);
  const isDark = useSignal(themeParams.isDark);
  const nameErrorId = useId();
  const { data } = useCategories(chatId);
  const existing = (data?.items ?? []).find(
    (c) => c.kind === "custom" && c.id === `chat:${categoryId}`
  );

  const [emoji, setEmoji] = useState(draft?.emoji ?? existing?.emoji ?? "🏷️");
  const [title, setTitle] = useState(draft?.title ?? existing?.title ?? "");
  const [askingDelete, setAskingDelete] = useState(false);

  // Track whether the user has interacted with the name field so we
  // don't flash an error on a fresh form. Fires on blur or first keystroke.
  const [nameTouched, setNameTouched] = useState(false);
  const name = title.trim();
  const taken = (data?.items ?? []).find(
    (c) =>
      c !== existing &&
      // The first try may have been saved after all.
      c.id !== `chat:${retry}` &&
      c.title.toLowerCase() === name.toLowerCase()
  );
  const nameProblem = !name
    ? "Name is required"
    : taken && `There is already a category called ${taken.title}`;
  const nameError = nameTouched && nameProblem;

  // True once the user has manually picked an emoji from the picker in
  // *this* session. Stops auto-suggest from overwriting their explicit
  // choice when they continue editing the name. Seeded `false` in both
  // add and edit modes — on edit, the user often wants the emoji to
  // re-sync after a title tweak (e.g. renaming "Food" → "Gym" should
  // update 🍜 → 🏋️). The picker's onEmojiClick flips this true for the
  // rest of the session.
  const userTouchedEmojiRef = useRef(Boolean(draft));

  useEffect(() => {
    if (existing && !draft) {
      setEmoji(existing.emoji);
      setTitle(existing.title);
    }
  }, [existing, draft]);

  // Leave this page by going back to wherever the user came from —
  // Manage Categories if they entered via that list, or the Add/Edit
  // expense form if they tapped "Create custom category" inside the
  // picker. Falls back to Manage if history is empty.
  const leaveCategoryPage = () => {
    if (window.history.length > 1) {
      router.history.back();
    } else {
      navigate({
        to: "/chat/$chatId/settings/categories",
        params: { chatId: String(chatId) },
      });
    }
  };

  useBackButton(leaveCategoryPage);

  // Emoji auto-suggest — runs synchronously against a local keyword index
  // (BASE_CATEGORIES + Unicode CLDR via emojilib). No debounce needed:
  // lookup is ~0ms, so firing on every keystroke is cheap and immediate.
  useEffect(() => {
    if (userTouchedEmojiRef.current) return;
    // The saved name keeps its saved emoji. Only a new name gets a suggestion.
    if (existing && title === existing.title) {
      setEmoji(existing.emoji);
      return;
    }
    if (title.trim().length < 2) return;
    const suggestion = suggestEmojiForTitle(title);
    if (suggestion) setEmoji(suggestion);
  }, [title, existing]);

  /** Set at once, so a fast second tap cannot save twice. */
  const left = useRef(false);
  const onSave = () => {
    // Telegram's buttons stay tappable behind the dialog.
    if (askingDelete || left.current) return;
    // Validate on click instead of pre-disabling the button. Marking the
    // field touched surfaces the inline error — better than a silently
    // unresponsive button.
    if (nameProblem) {
      hapticFeedback.notificationOccurred("error");
      setNameTouched(true);
      return;
    }
    left.current = true;
    if (categoryId) void update(categoryId, { emoji, title: name });
    else void create({ emoji, title: name }, retry);
    leaveCategoryPage();
  };

  const onDelete = () => {
    if (!categoryId || left.current) return;
    hapticFeedback.impactOccurred("medium");
    setAskingDelete(true);
  };

  // Keep a ref to the latest onSave so the click handler (registered once)
  // always calls the freshest closure — avoids re-subscribing on every
  // keystroke, which was making the main button flicker per input change.
  const onSaveRef = useRef(onSave);
  onSaveRef.current = onSave;

  // Register the main-button click handler exactly once on mount.
  useEffect(() => {
    mainButton.mount();
    mainButton.setParams({ isVisible: true });
    const off = mainButton.onClick(() => onSaveRef.current());
    return () => {
      off();
      mainButton.setParams({ isVisible: false });
    };
  }, []);

  // Always enabled: validation happens on click, not via pre-disabling.
  useEffect(() => {
    mainButton.setParams({
      text: isEdit ? "Save" : "Create",
      isEnabled: true,
      isLoaderVisible: false,
    });
  }, [isEdit]);

  // Keep a ref to the latest onDelete for the same reason we do for onSave
  // — register the secondary button click handler once and dispatch the
  // latest closure, without re-subscribing on every keystroke.
  const onDeleteRef = useRef(onDelete);
  onDeleteRef.current = onDelete;

  // Secondary button registration (edit mode only) + teardown. Registers
  // the click handler exactly once. Cleanup hides the button AND resets the
  // custom danger colors back to undefined so a downstream page that uses
  // secondaryButton doesn't inherit red styling.
  useEffect(() => {
    if (!isEdit) return;
    secondaryButton.mount();
    secondaryButton.setParams({
      text: "Delete category",
      isVisible: true,
      // Same pattern as the expense-cell delete: keep the TMA's default
      // bg, tint the label with the theme's destructive colour so it
      // stays consistent across screens and adapts to light/dark themes.
      textColor: tDestructiveTextColor,
    });
    const off = secondaryButton.onClick(() => onDeleteRef.current());
    return () => {
      off();
      secondaryButton.setParams({
        isVisible: false,
        // Reset to theme defaults so downstream screens don't inherit
        // the destructive tint.
        textColor: undefined,
      });
    };
  }, [isEdit, tDestructiveTextColor]);

  return (
    <TelegramScreen>
      <div className="mx-6 flex flex-col items-center gap-3 pb-6 text-center">
        <EmojiTile className="bg-card size-[100px] rounded-[30px] text-[56px]">
          {emoji}
        </EmojiTile>
        <div className="text-heading max-w-full truncate font-semibold">
          {title || "Category name"}
        </div>
      </div>

      <Section>
        <SectionHeader>
          <span>Name</span>
          <span className="tabular-nums">
            {title.length} / {TITLE_MAX_LENGTH} characters
          </span>
        </SectionHeader>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              aria-label="Name"
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? nameErrorId : undefined}
              placeholder="e.g. Bali Trip"
              value={title}
              maxLength={TITLE_MAX_LENGTH}
              onValueChange={(value) => {
                setTitle(value);
                if (!nameTouched) setNameTouched(true);
              }}
              onBlur={() => setNameTouched(true)}
            />
          </Cell>
        </SectionContent>
        {nameError && (
          <SectionFooter id={nameErrorId} variant="error">
            {nameError}
          </SectionFooter>
        )}
      </Section>

      <Section>
        <SectionHeader>Emoji</SectionHeader>
        <SectionContent>
          {/* The picker sets its colors on its own root element, so they
              must be overridden there: inherited values lose. */}
          <EmojiPicker
            className="[--epr-horizontal-padding:5px]! [--epr-bg-color:var(--card)]! [--epr-category-label-bg-color:var(--card)]! [--epr-category-label-text-color:var(--muted-foreground)]! [--epr-text-color:var(--foreground)]! [--epr-hover-bg-color:var(--press)]! [--epr-focus-bg-color:var(--press)]! [--epr-highlight-color:var(--primary)]! [--epr-category-icon-active-color:var(--primary)]!"
            onEmojiClick={(e) => {
              hapticFeedback.selectionChanged();
              // Manual pick — lock out further auto-suggest so name edits
              // don't overwrite the user's explicit choice.
              userTouchedEmojiRef.current = true;
              setEmoji(e.emoji);
            }}
            theme={isDark ? Theme.DARK : Theme.LIGHT}
            emojiStyle={EmojiStyle.NATIVE}
            width="100%"
            height={380}
            lazyLoadEmojis
            skinTonesDisabled
            previewConfig={{ showPreview: false }}
            searchDisabled
          />
        </SectionContent>
      </Section>

      {categoryId && (
        <ConfirmDialog
          open={askingDelete}
          onOpenChange={setAskingDelete}
          title={`Delete "${existing?.emoji ?? ""} ${existing?.title ?? "this category"}"?`}
          description="Any expenses currently tagged with this category will be set to Uncategorized. This cannot be undone."
          action="Delete"
          destructive
          onConfirm={() => {
            if (!existing) return;
            left.current = true;
            void remove(categoryId, existing);
            leaveCategoryPage();
          }}
        />
      )}
    </TelegramScreen>
  );
}
