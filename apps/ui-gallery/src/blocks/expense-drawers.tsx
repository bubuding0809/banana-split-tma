import { type ReactNode, useEffect, useRef, useState } from "react";
import { PlusIcon, SlidersHorizontalIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { Chip, ChipGroup } from "@repo/ui/components/chip-group";
import { DrawerBody, DrawerFooter } from "@repo/ui/components/drawer";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import {
  Empty,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";
import { SearchInput } from "@repo/ui/components/input";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { Tile, TileGrid, TileMedia, TileTitle } from "@repo/ui/components/tile";
import { CATEGORIES } from "./data";
import { Errors, Tick } from "./expense-fields";
import {
  ALL_CURRENCIES,
  BASE_CURRENCY,
  callback,
  type Currency,
  type Frequency,
  needsWeekday,
  NO_REPEAT,
  type Preset,
  PRESET_LABEL,
  type Recurrence,
  sortDays,
  str,
  todayKey,
  UNIT,
  type Weekday,
  weekdayOf,
  WEEKDAYS,
} from "./expense-lib";
import { type Params, useNav } from "./shell";

interface DrawerProps {
  params: Params;
  close: () => void;
}

const CurrencySection = ({
  title,
  currencies,
  value,
  onPick,
}: {
  title?: string;
  currencies: Currency[];
  value: string;
  onPick: (code: string) => void;
}) =>
  currencies.length > 0 && (
    <Section>
      {title && <SectionHeader>{title}</SectionHeader>}
      <SectionContent>
        {currencies.map(({ code, flag, name }) => (
          <Cell
            key={code}
            render={<button type="button" />}
            onClick={() => onPick(code)}
          >
            <CellMedia variant="avatar" aria-hidden>
              <EmojiTile className="bg-transparent text-[34px]">
                {flag}
              </EmojiTile>
            </CellMedia>
            <CellContent>
              <CellTitle>{name}</CellTitle>
              <CellDescription>{code}</CellDescription>
            </CellContent>
            {value === code && (
              <CellAction>
                <Tick />
              </CellAction>
            )}
          </Cell>
        ))}
      </SectionContent>
    </Section>
  );

/** Params: selected, featured, showRecent, footer, onPick(code). */
export const CurrencyPicker = ({ params, close }: DrawerProps) => {
  const [query, setQuery] = useState("");
  const [value, setValue] = useState(
    str(params.selected) ?? str(params.value) ?? BASE_CURRENCY
  );
  const featured = Array.isArray(params.featured)
    ? params.featured.map(String)
    : [BASE_CURRENCY];
  const recent = ["JPY"].filter(
    (code) => params.showRecent !== false && !featured.includes(code)
  );
  const needle = query.trim().toLowerCase();
  const found = ALL_CURRENCIES.filter(({ code, name }) =>
    `${code} ${name}`.toLowerCase().includes(needle)
  );
  const shared = {
    value,
    onPick: (code: string) => {
      setValue(code);
      callback<[string]>(params.onPick)?.(code);
      close();
    },
  };
  return (
    <DrawerBody>
      {/* Keeps the drawer from jumping while the list is filtered. */}
      <div className="min-h-[560px]">
        <SearchInput
          className="mx-(--page-x) mb-6"
          placeholder="Search"
          aria-label="Search currencies"
          enterKeyHint="search"
          value={query}
          onValueChange={setQuery}
        />
        {needle ? (
          <CurrencySection currencies={found} {...shared} />
        ) : (
          <>
            <CurrencySection
              title="Featured Currencies"
              currencies={ALL_CURRENCIES.filter(({ code }) =>
                featured.includes(code)
              )}
              {...shared}
            />
            <CurrencySection
              title="Recently used currencies"
              currencies={ALL_CURRENCIES.filter(({ code }) =>
                recent.includes(code)
              )}
              {...shared}
            />
            <CurrencySection
              title="Other currencies"
              currencies={ALL_CURRENCIES.filter(
                ({ code }) => !featured.includes(code) && !recent.includes(code)
              )}
              {...shared}
            />
            <p className="text-caption text-section-label mx-8 mb-3 text-center">
              {str(params.footer) ??
                "That’s all the currencies we support for now!"}
            </p>
          </>
        )}
        {found.length === 0 && (
          <Empty>
            <EmptyMedia>💱</EmptyMedia>
            <EmptyTitle>No currency found</EmptyTitle>
            <EmptyDescription>
              Try a code like USD or a country name.
            </EmptyDescription>
          </Empty>
        )}
      </div>
    </DrawerBody>
  );
};

/** Params: selected, includeNone, onPick(id), onCreate(), onOrganize(). */
export const CategoryPicker = ({ params, close }: DrawerProps) => {
  const { push } = useNav();
  const [value, setValue] = useState(str(params.selected) ?? str(params.value));
  const leave = (custom: unknown, screen: string) => {
    close();
    const go = callback<[]>(custom) ?? (() => push(screen));
    go();
  };
  const tile = ({
    id,
    emoji,
    title,
  }: {
    id: string;
    emoji: string;
    title: string;
  }) => (
    <Tile
      key={id}
      selected={value === id}
      render={<button type="button" aria-pressed={value === id} />}
      onClick={() => {
        setValue(id);
        callback<[string]>(params.onPick)?.(id);
        close();
      }}
    >
      <TileMedia>{emoji}</TileMedia>
      <TileTitle>{title}</TileTitle>
    </Tile>
  );
  return (
    <>
      <DrawerBody>
        {params.includeNone === true && (
          <>
            <SectionHeader className="mx-(--page-x)">
              Uncategorized
            </SectionHeader>
            <TileGrid className="px-4 pb-5 pt-0">
              {tile({ id: "none", emoji: "❓", title: "Uncategorized" })}
            </TileGrid>
          </>
        )}
        <TileGrid className="px-4 pb-2 pt-0">
          {CATEGORIES.map(tile)}
          <Tile
            dashed
            render={<button type="button" />}
            onClick={() => leave(params.onCreate, "settings-category-new")}
          >
            <TileMedia>
              <PlusIcon />
            </TileMedia>
            <TileTitle>Create</TileTitle>
          </Tile>
        </TileGrid>
      </DrawerBody>
      <DrawerFooter>
        <Button
          variant="secondary"
          onClick={() => leave(params.onOrganize, "settings-organize")}
        >
          <SlidersHorizontalIcon className="size-5" />
          Reorder or hide categories
        </Button>
      </DrawerFooter>
    </>
  );
};

const PRESETS: Preset[] = ["NONE", "DAILY", "WEEKLY", "MONTHLY", "YEARLY"];
const FREQUENCIES = Object.keys(UNIT) as Frequency[];

const SelectCell = ({
  label,
  value,
  onChange,
  items,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  items: { value: string; label: string }[];
}) => (
  <Select
    items={items}
    value={value}
    onValueChange={(next) => next !== null && onChange(next)}
  >
    <Cell render={<SelectTrigger aria-label={label} />}>
      <CellContent>
        <CellTitle>{label}</CellTitle>
      </CellContent>
      <CellAction>
        <SelectValue />
      </CellAction>
    </Cell>
    <SelectContent>
      {items.map((item) => (
        <SelectItem key={item.value} value={item.value}>
          {item.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);

/** Params: value (Recurrence), date (start), onPick(recurrence). */
export const RecurrencePicker = ({ params, close }: DrawerProps) => {
  const [value, setValue] = useState(
    (params.value as Recurrence | undefined) ?? NO_REPEAT
  );
  const [page, setPage] = useState<"presets" | "weekly" | "custom">("presets");
  const [days, setDays] = useState<Weekday[]>([]);
  const startDay = weekdayOf(str(params.date) ?? todayKey());
  const defaultDays = startDay ? [startDay] : [];

  // The pressed row goes away with its page, so focus moves to the new page.
  const body = useRef<HTMLDivElement>(null);
  const shownPage = useRef(page);
  useEffect(() => {
    if (shownPage.current === page) return;
    shownPage.current = page;
    body.current?.focus({ preventScroll: true });
  }, [page]);

  const commit = (next: Recurrence) => {
    setValue(next);
    callback<[Recurrence]>(params.onPick)?.(next);
  };
  const choose = (preset: Preset) => {
    if (preset === "WEEKLY") {
      const keep = value.preset === "WEEKLY" && value.weekdays.length > 0;
      setDays(keep ? value.weekdays : defaultDays);
      setPage("weekly");
      return;
    }
    commit({ ...value, preset, weekdays: [] });
    close();
  };
  const openCustom = () => {
    if (value.preset !== "CUSTOM")
      commit({
        ...value,
        preset: "CUSTOM",
        weekdays: value.weekdays.length > 0 ? value.weekdays : defaultDays,
      });
    setPage("custom");
  };
  const layout = (
    content: ReactNode,
    done?: { disabled: boolean; onClick: () => void }
  ) => (
    <>
      <DrawerBody ref={body}>{content}</DrawerBody>
      {done && (
        <DrawerFooter className="grid-cols-2">
          <Button variant="secondary" onClick={() => setPage("presets")}>
            « Back
          </Button>
          <Button {...done}>Done</Button>
        </DrawerFooter>
      )}
    </>
  );

  if (page === "weekly")
    return layout(
      <Section>
        <SectionHeader>Weekly: repeat on</SectionHeader>
        <SectionContent>
          {WEEKDAYS.map(({ id, full }) => (
            <Cell key={id} render={<label />}>
              <CellContent>
                <CellTitle>{full}</CellTitle>
              </CellContent>
              <CellAction>
                <Checkbox
                  variant="check"
                  checked={days.includes(id)}
                  onCheckedChange={(checked) =>
                    setDays(
                      sortDays(
                        checked
                          ? [...days, id]
                          : days.filter((day) => day !== id)
                      )
                    )
                  }
                />
              </CellAction>
            </Cell>
          ))}
        </SectionContent>
      </Section>,
      {
        disabled: days.length === 0,
        onClick: () => {
          commit({ ...value, preset: "WEEKLY", weekdays: days });
          close();
        },
      }
    );

  if (page === "custom")
    return layout(
      <>
        <Section>
          <SectionHeader>Repeat every</SectionHeader>
          <SectionContent>
            <SelectCell
              label="Interval"
              value={String(value.customInterval)}
              onChange={(next) =>
                commit({ ...value, customInterval: Number(next) })
              }
              items={Array.from({ length: 12 }, (_, index) => ({
                value: String(index + 1),
                label: String(index + 1),
              }))}
            />
            <SelectCell
              label="Frequency"
              value={value.customFrequency}
              onChange={(next) =>
                commit({
                  ...value,
                  customFrequency: next as Frequency,
                  weekdays:
                    next === "WEEKLY" && value.weekdays.length === 0
                      ? defaultDays
                      : value.weekdays,
                })
              }
              items={FREQUENCIES.map((frequency) => ({
                value: frequency,
                label: `${UNIT[frequency]}${value.customInterval === 1 ? "" : "s"}`,
              }))}
            />
          </SectionContent>
        </Section>
        {value.customFrequency === "WEEKLY" && (
          <Section>
            <SectionHeader>On these days</SectionHeader>
            <SectionContent className="p-2.5">
              <ChipGroup
                multiple
                aria-label="On these days"
                className="grid grid-cols-7 justify-items-center gap-0"
                value={value.weekdays}
                onValueChange={(next) =>
                  commit({ ...value, weekdays: sortDays(next) })
                }
              >
                {WEEKDAYS.map(({ id, full, letter }) => (
                  <Chip key={id} value={id} aria-label={full} shape="round">
                    {letter}
                  </Chip>
                ))}
              </ChipGroup>
            </SectionContent>
            <Errors list={[needsWeekday(value) && "Pick at least one day"]} />
          </Section>
        )}
      </>,
      { disabled: needsWeekday(value), onClick: close }
    );

  return layout(
    <Section>
      <SectionContent>
        {PRESETS.map((preset) => (
          <Cell
            key={preset}
            render={<button type="button" />}
            onClick={() => choose(preset)}
          >
            <CellContent>
              <CellTitle>{PRESET_LABEL[preset]}</CellTitle>
            </CellContent>
            {value.preset === preset && (
              <CellAction>
                <Tick />
              </CellAction>
            )}
            {preset === "WEEKLY" && <CellChevron />}
          </Cell>
        ))}
        <Cell
          tone="primary"
          render={<button type="button" />}
          onClick={openCustom}
        >
          <CellContent>
            <CellTitle>Custom…</CellTitle>
          </CellContent>
          {value.preset === "CUSTOM" && (
            <CellAction>
              <Tick />
            </CellAction>
          )}
          <CellChevron />
        </Cell>
      </SectionContent>
    </Section>
  );
};
