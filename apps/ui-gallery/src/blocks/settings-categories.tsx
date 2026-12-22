import { useId, useRef, useState } from "react";
import { PlusIcon, SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Input } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionFooter,
  SectionHeader,
} from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@repo/ui/components/tabs";
import {
  Tile,
  TileDot,
  TileGrid,
  TileMedia,
  TileTitle,
} from "@repo/ui/components/tile";
import { ActionRow, ConfirmDialog, EmojiMedia } from "./settings-parts";
import {
  defaultOrder,
  getSettings,
  type SettingsCategory,
  updateSettings,
  useBusy,
  useSettings,
} from "./settings-store";
import { NativeButtons, type Params, useNav } from "./shell";

const PREVIEW_COUNT = 8;

export const Categories = () => {
  const { push } = useNav();
  const { categories } = useSettings();
  const visible = categories.filter(({ hidden }) => !hidden);
  const hiddenCount = categories.length - visible.length;
  const moreCount = Math.max(0, visible.length - PREVIEW_COUNT);
  const custom = categories.filter((item) => item.custom);
  const summary = [
    moreCount > 0 && `+ ${moreCount} more`,
    hiddenCount > 0 && `${hiddenCount} hidden`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Section>
        <SectionHeader>Picker preview</SectionHeader>
        <SectionContent>
          <Cell
            render={<button type="button" />}
            onClick={() => push("settings-organize")}
          >
            <CellMedia className="text-primary">
              <SlidersHorizontalIcon strokeWidth={1.8} />
            </CellMedia>
            <CellContent>
              <CellTitle>Reorder &amp; hide tiles</CellTitle>
            </CellContent>
            <CellChevron />
          </Cell>
          {visible.length > 0 && (
            <>
              <TileGrid className="pt-1">
                {visible.slice(0, PREVIEW_COUNT).map((item) => (
                  <Tile key={item.id} className="active:opacity-100">
                    {item.custom && <TileDot />}
                    <TileMedia>{item.emoji}</TileMedia>
                    <TileTitle>{item.title}</TileTitle>
                  </Tile>
                ))}
              </TileGrid>
              {summary && (
                <p className="text-caption text-muted-foreground -mt-0.5 pb-3 text-center">
                  {summary}
                </p>
              )}
            </>
          )}
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Custom</SectionHeader>
        <SectionContent>
          <ActionRow
            icon={<PlusIcon />}
            onClick={() => push("settings-category-new")}
          >
            Create custom category
          </ActionRow>
          {custom.map((item) => (
            <Cell
              key={item.id}
              render={<button type="button" />}
              onClick={() => push("settings-category-edit", { id: item.id })}
            >
              <EmojiMedia>{item.emoji}</EmojiMedia>
              <CellContent>
                <CellTitle>{item.title}</CellTitle>
              </CellContent>
              <CellChevron />
            </Cell>
          ))}
          {custom.length === 0 && (
            <Cell>
              <CellContent>
                <CellTitle>No custom categories yet</CellTitle>
                <CellDescription>
                  Tap Create custom category above to add your first one.
                </CellDescription>
              </CellContent>
            </Cell>
          )}
        </SectionContent>
      </Section>
      <Section>
        <SectionHeader>Base</SectionHeader>
        <SectionContent>
          {defaultOrder(categories)
            .filter((item) => !item.custom)
            .map((item) => (
              <Cell key={item.id}>
                <EmojiMedia>{item.emoji}</EmojiMedia>
                <CellContent>
                  <CellTitle>{item.title}</CellTitle>
                </CellContent>
              </Cell>
            ))}
        </SectionContent>
      </Section>
    </>
  );
};

const EMOJI_GROUPS = [
  {
    name: "Food",
    emoji:
      "🍜 🍕 🍔 🍣 🍱 🥗 🌮 🍝 🍛 🍗 🥐 🍞 🥑 🍎 🍌 🍓 🍰 🍩 🍪 🍫 🍦 ☕ 🍵 🧋 🥤 🍺 🍷 🍸 🥂 🍾",
  },
  {
    name: "Travel",
    emoji:
      "✈️ 🚕 🚗 🚌 🚆 🚇 🚲 🛵 ⛽ 🅿️ 🚢 ⛴️ 🏨 🏠 🏝️ 🏖️ 🏔️ ⛺ 🗺️ 🧳 🎫 🗼 🏯 🌋 🌅 🌃 🚁 🛶 🚡 🛂",
  },
  {
    name: "Fun",
    emoji:
      "🎟️ 🎬 🎮 🎤 🎧 🎸 🎹 🎨 🎳 🎯 🎲 🧩 ⚽ 🏀 🎾 🏸 🏊 🏋️ 🧘 🚴 ⛷️ 🏄 🎉 🎂 🎁 🎈 🏆 🎡 🎢 🃏",
  },
  {
    name: "Things",
    emoji:
      "🏷️ 🛒 🛍️ 👕 👟 👜 💄 💊 🏥 🦷 📱 💻 📷 🔌 💡 🚿 🧹 🧺 🔧 🪴 🐶 🐱 📚 ✏️ 💼 💰 💳 🧾 📦 ✨",
  },
].map(({ name, emoji }) => ({ name, emoji: emoji.split(" ") }));

const SUGGESTIONS: [RegExp, string][] = [
  [/gym|fitness|workout/, "🏋️"],
  [/pet|dog|vet/, "🐶"],
  [/cat/, "🐱"],
  [/bali|beach|island/, "🏝️"],
  [/flight|plane|travel|trip/, "✈️"],
  [/coffee|cafe/, "☕"],
  [/taxi|cab|ride/, "🚕"],
  [/food|dinner|lunch|ramen|noodle/, "🍜"],
  [/pizza/, "🍕"],
  [/sushi/, "🍣"],
  [/beer|drink|bar/, "🍺"],
  [/movie|cinema/, "🎬"],
  [/game/, "🎮"],
  [/music|concert/, "🎤"],
  [/gift|present/, "🎁"],
  [/birthday|cake/, "🎂"],
  [/rent|home|house/, "🏠"],
  [/hotel|stay/, "🏨"],
  [/groc|market/, "🛒"],
  [/shop|clothes/, "🛍️"],
  [/book|school|study/, "📚"],
  [/health|doctor|clinic/, "🏥"],
  [/medicine|pharmacy/, "💊"],
  [/phone|mobile/, "📱"],
  [/fuel|petrol/, "⛽"],
  [/bill|electric|util/, "💡"],
  [/water/, "🚿"],
  [/plant|garden/, "🪴"],
  [/laundry/, "🧺"],
  [/party/, "🎉"],
  [/ski|snow/, "⛷️"],
];
const suggestEmoji = (name: string) =>
  name.trim().length < 2
    ? undefined
    : SUGGESTIONS.find(([words]) => words.test(name.toLowerCase()))?.[1];

const MAX_NAME = 16;

const CategoryForm = ({ existing }: { existing?: SettingsCategory }) => {
  const { back } = useNav();
  const snackbar = useSnackbar();
  const errorId = useId();
  const [busy, run] = useBusy();
  const [title, setTitle] = useState(existing?.title ?? "");
  const [emoji, setEmoji] = useState(existing?.emoji ?? "🏷️");
  const [touched, setTouched] = useState(false);
  const [asking, setAsking] = useState(false);
  // Once the user picks an emoji, typing no longer changes it.
  const picked = useRef(false);
  const invalid = touched && !title.trim();

  const changeTitle = (next: string) => {
    setTitle(next);
    setTouched(true);
    const suggestion = picked.current ? undefined : suggestEmoji(next);
    if (suggestion) setEmoji(suggestion);
  };

  const save = () => {
    if (!title.trim()) {
      setTouched(true);
      return;
    }
    run(() => {
      const { categories } = getSettings();
      const next = { emoji, title: title.trim() };
      updateSettings({
        categories: existing
          ? categories.map((item) =>
              item.id === existing.id ? { ...item, ...next } : item
            )
          : [
              ...categories,
              { id: `c${Date.now()}`, custom: true, hidden: false, ...next },
            ],
      });
      back();
    });
  };

  const remove = () => {
    updateSettings({
      categories: getSettings().categories.filter(
        ({ id }) => id !== existing?.id
      ),
    });
    snackbar.show({ title: "Category deleted" });
    back();
  };

  return (
    <>
      <div className="mx-6 mb-6 flex flex-col items-center gap-3 text-center">
        <EmojiTile
          aria-hidden
          className="bg-card size-[100px] rounded-[30px] text-[56px]"
        >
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
            {title.length} / {MAX_NAME} characters
          </span>
        </SectionHeader>
        <SectionContent>
          <Cell render={<label />}>
            <Input
              name="title"
              aria-label="Name"
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              autoComplete="off"
              placeholder="e.g. Bali Trip"
              maxLength={MAX_NAME}
              value={title}
              onValueChange={changeTitle}
              onBlur={() => setTouched(true)}
            />
          </Cell>
        </SectionContent>
        {invalid && (
          <SectionFooter id={errorId} className="text-destructive">
            Name is required
          </SectionFooter>
        )}
      </Section>
      <Section>
        <SectionHeader>Emoji</SectionHeader>
        <SectionContent className="p-3">
          <Tabs defaultValue="Food">
            <TabsList aria-label="Emoji group">
              {EMOJI_GROUPS.map(({ name }) => (
                <TabsTrigger key={name} value={name}>
                  {name}
                </TabsTrigger>
              ))}
            </TabsList>
            {EMOJI_GROUPS.map((group) => (
              <TabsContent key={group.name} value={group.name}>
                {/* GAP: no emoji picker, so this is a TileGrid made smaller. */}
                <TileGrid className="grid-cols-[repeat(6,minmax(0,1fr))] gap-1 p-0 pt-2.5">
                  {group.emoji.map((option) => (
                    <Tile
                      key={option}
                      selected={option === emoji}
                      className={
                        option === emoji
                          ? "bg-primary/20 aspect-auto h-12 rounded-[14px]"
                          : "aspect-auto h-12 rounded-[14px] bg-transparent"
                      }
                      render={
                        <button
                          type="button"
                          aria-label={option}
                          aria-pressed={option === emoji}
                        />
                      }
                      onClick={() => {
                        picked.current = true;
                        setEmoji(option);
                      }}
                    >
                      <TileMedia>{option}</TileMedia>
                    </Tile>
                  ))}
                </TileGrid>
              </TabsContent>
            ))}
          </Tabs>
        </SectionContent>
      </Section>
      {existing && (
        <ConfirmDialog
          open={asking}
          onOpenChange={setAsking}
          destructive
          title={`Delete "${existing.emoji} ${existing.title}"?`}
          description="Any expenses currently tagged with this category will be set to Uncategorized. This cannot be undone."
          action="Delete"
          onConfirm={remove}
        />
      )}
      <NativeButtons>
        {existing && (
          <Button
            variant="destructive-secondary"
            className="px-3"
            disabled={busy}
            onClick={() => setAsking(true)}
          >
            Delete category
          </Button>
        )}
        <Button loading={busy} onClick={save}>
          {existing ? "Save" : "Create"}
        </Button>
      </NativeButtons>
    </>
  );
};

export const CategoryNew = () => <CategoryForm />;

export const CategoryEdit = ({ params }: { params: Params }) => {
  const [existing] = useState(() => {
    const custom = getSettings().categories.filter((item) => item.custom);
    return custom.find(({ id }) => id === params.id) ?? custom[0];
  });
  return <CategoryForm existing={existing} />;
};
