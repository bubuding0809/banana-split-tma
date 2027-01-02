import { hapticFeedback } from "@telegram-apps/sdk-react";
import {
  ArrowDown,
  ArrowDownUp,
  ArrowLeft,
  ArrowUp,
  Banknote,
  Calendar,
  CalendarArrowUp,
  Clock,
  DollarSign,
  Link as LinkIcon,
  Tag,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@repo/ui/components/accordion";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellControl,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { Checkbox } from "@repo/ui/components/checkbox";
import { DrawerBody } from "@repo/ui/components/drawer";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/radio-group";
import {
  Section,
  SectionContent,
  SectionHeader,
} from "@repo/ui/components/section";
import { Switch } from "@repo/ui/components/switch";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";
import CurrencyFlag from "@/components/ui/CurrencyFlag";
import { useBackButton } from "@/hooks/useBackButton";
import type { FiltersView, TransactionFilters } from "./TransactionFiltersBar";

const TITLES: Record<FiltersView, string> = {
  filters: "Filters",
  date: "Jump to date",
  sort: "Sort options",
  category: "Categories",
  currency: "Currencies",
};

const FilterSwitch = ({
  color,
  icon,
  title,
  description,
  checked,
  onCheckedChange,
}: {
  color: IconTileColor;
  icon: ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <Cell render={<label />}>
    <CellMedia>
      <IconTile color={color}>{icon}</IconTile>
    </CellMedia>
    <CellContent>
      <CellTitle>{title}</CellTitle>
      <CellCaption>{description}</CellCaption>
    </CellContent>
    <CellAction>
      <Switch
        aria-label={title}
        checked={checked}
        onCheckedChange={onCheckedChange}
      />
    </CellAction>
  </Cell>
);

const SortSection = <Value extends string>({
  title,
  value,
  options,
  onChange,
}: {
  title: string;
  value: Value;
  options: {
    value: Value;
    label: string;
    color: IconTileColor;
    icon: ReactNode;
  }[];
  onChange: (value: Value) => void;
}) => (
  <Section>
    <SectionHeader>{title}</SectionHeader>
    <SectionContent>
      <RadioGroup
        aria-label={title}
        value={value}
        onValueChange={(next) => onChange(next as Value)}
      >
        {options.map((option) => (
          <Cell key={option.value} render={<label />}>
            <CellMedia>
              <IconTile color={option.color}>{option.icon}</IconTile>
            </CellMedia>
            <CellContent>
              <CellTitle>{option.label}</CellTitle>
            </CellContent>
            <CellAction>
              <RadioGroupItem value={option.value} aria-label={option.label} />
            </CellAction>
          </Cell>
        ))}
      </RadioGroup>
    </SectionContent>
  </Section>
);

export interface TransactionMonth {
  monthKey: string;
  monthDisplay: string;
  dates: { key: string; display: string; transactionIds: string[] }[];
}

interface TransactionFiltersModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  view: FiltersView;
  onViewChange: (view: FiltersView) => void;
  /** The ones that have expenses. */
  categories: { id: string; emoji: string; title: string }[];
  /** The ones in use. */
  currencies: {
    code: string;
    name: string;
    flagEmoji: string;
    countryCode: string;
  }[];
  isPersonal: boolean;
  filters: TransactionFilters;
  onFiltersChange: (changes: Partial<TransactionFilters>) => void;
  months: TransactionMonth[];
  /** Gets the transactions of the picked day. */
  onDateSelect: (transactionIds: string[]) => void;
}

const TransactionFiltersModal = ({
  open,
  onOpenChange,
  view,
  onViewChange,
  categories,
  currencies,
  isPersonal,
  filters: {
    showPayments,
    relatedOnly,
    sortBy,
    sortOrder,
    categoryFilters,
    currencyFilters,
  },
  onFiltersChange,
  months,
  onDateSelect,
}: TransactionFiltersModalProps) => {
  const goTo = (next: FiltersView) => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    onViewChange(next);
  };
  const change = (changes: Partial<TransactionFilters>) => {
    hapticFeedback.selectionChanged.ifAvailable();
    onFiltersChange(changes);
  };

  // Goes before the drawer's own handler, which closes it.
  useBackButton(() => goTo("filters"), {
    active: open && view !== "filters",
    overlay: true,
  });

  return (
    <TelegramDrawer
      open={open}
      onOpenChange={onOpenChange}
      title={TITLES[view]}
    >
      <DrawerBody className="min-h-[330px]">
        {view !== "filters" && (
          <Button
            variant="ghost"
            size="toolbar"
            className="-mt-3 mb-1.5 ml-3 gap-1.5"
            onClick={() => goTo("filters")}
          >
            <ArrowLeft className="size-5" />
            Filters
          </Button>
        )}

        {view === "filters" && (
          <Section>
            <SectionContent>
              <Cell
                tone="primary"
                render={<button type="button" onClick={() => goTo("date")} />}
              >
                <CellMedia>
                  <CalendarArrowUp strokeWidth={1.8} />
                </CellMedia>
                <CellContent>
                  <CellTitle>Jump to date</CellTitle>
                </CellContent>
              </Cell>
              {!isPersonal && (
                <>
                  <FilterSwitch
                    color="blue"
                    icon={<LinkIcon />}
                    title="Involves me"
                    description="Only what you paid for or have a part in"
                    checked={relatedOnly}
                    onCheckedChange={(checked) =>
                      change({ relatedOnly: checked })
                    }
                  />
                  <FilterSwitch
                    color="green"
                    icon={<DollarSign />}
                    title="Show payments"
                    description="What people paid each other, next to the expenses"
                    checked={showPayments}
                    onCheckedChange={(checked) =>
                      change({ showPayments: checked })
                    }
                  />
                </>
              )}
              <Cell
                render={
                  <button type="button" onClick={() => goTo("category")} />
                }
              >
                <CellMedia>
                  <IconTile color="orange">
                    <Tag />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>Categories</CellTitle>
                </CellContent>
                <CellAction>{categoryFilters.length || "All"}</CellAction>
                <CellChevron />
              </Cell>
              {currencies.length > 1 && (
                <Cell
                  render={
                    <button type="button" onClick={() => goTo("currency")} />
                  }
                >
                  <CellMedia>
                    <IconTile color="cyan">
                      <Banknote />
                    </IconTile>
                  </CellMedia>
                  <CellContent>
                    <CellTitle>Currencies</CellTitle>
                  </CellContent>
                  <CellAction>{currencyFilters.length || "All"}</CellAction>
                  <CellChevron />
                </Cell>
              )}
              <Cell
                render={<button type="button" onClick={() => goTo("sort")} />}
              >
                <CellMedia>
                  <IconTile color="purple">
                    <ArrowDownUp />
                  </IconTile>
                </CellMedia>
                <CellContent>
                  <CellTitle>Sort options</CellTitle>
                  <CellCaption>
                    {sortBy === "date" ? "Transaction date" : "Created at"} •{" "}
                    {sortOrder === "desc" ? "Newest first" : "Oldest first"}
                  </CellCaption>
                </CellContent>
                <CellChevron />
              </Cell>
            </SectionContent>
          </Section>
        )}

        {view === "category" && (
          <Section>
            <SectionContent>
              {categories.length === 0 && (
                <p className="text-callout text-muted-foreground p-4 text-center">
                  No expenses yet
                </p>
              )}
              {categories.map(({ id, emoji, title }) => (
                <Cell key={id} render={<label />}>
                  <CellControl>
                    <Checkbox
                      aria-label={title}
                      checked={categoryFilters.includes(id)}
                      onCheckedChange={(checked) =>
                        change({
                          categoryFilters: checked
                            ? [...categoryFilters, id]
                            : categoryFilters.filter((other) => other !== id),
                        })
                      }
                    />
                  </CellControl>
                  <CellMedia variant="emoji">{emoji}</CellMedia>
                  <CellContent>
                    <CellTitle className="capitalize">{title}</CellTitle>
                  </CellContent>
                </Cell>
              ))}
            </SectionContent>
          </Section>
        )}

        {view === "currency" && (
          <Section>
            <SectionContent>
              {currencies.map(({ code, name, flagEmoji, countryCode }) => (
                <Cell key={code} render={<label />}>
                  <CellControl>
                    <Checkbox
                      aria-label={name}
                      checked={currencyFilters.includes(code)}
                      onCheckedChange={(checked) =>
                        change({
                          currencyFilters: checked
                            ? [...currencyFilters, code]
                            : currencyFilters.filter((other) => other !== code),
                        })
                      }
                    />
                  </CellControl>
                  <CellMedia variant="avatar">
                    <CurrencyFlag
                      countryCode={countryCode}
                      flagEmoji={flagEmoji}
                    />
                  </CellMedia>
                  <CellContent>
                    <CellTitle>{name}</CellTitle>
                    <CellDescription>{code}</CellDescription>
                  </CellContent>
                </Cell>
              ))}
            </SectionContent>
          </Section>
        )}

        {view === "sort" && (
          <>
            <SortSection
              title="Sort by"
              value={sortBy}
              onChange={(value) => change({ sortBy: value })}
              options={[
                {
                  value: "date",
                  label: "Transaction Date",
                  color: "orange",
                  icon: <Calendar />,
                },
                {
                  value: "createdAt",
                  label: "Created At",
                  color: "purple",
                  icon: <Clock />,
                },
              ]}
            />
            <SortSection
              title="Order"
              value={sortOrder}
              onChange={(value) => change({ sortOrder: value })}
              options={[
                {
                  value: "desc",
                  label: "Newest first",
                  color: "gray",
                  icon: <ArrowDown />,
                },
                {
                  value: "asc",
                  label: "Oldest first",
                  color: "gray",
                  icon: <ArrowUp />,
                },
              ]}
            />
          </>
        )}

        {view === "date" && (
          <Section>
            <SectionHeader>Choose via a month</SectionHeader>
            <SectionContent>
              {months.length === 0 && (
                <p className="text-callout text-muted-foreground p-4 text-center">
                  No months available
                </p>
              )}
              <Accordion>
                {months.map(({ monthKey, monthDisplay, dates }) => (
                  <AccordionItem key={monthKey} value={monthKey}>
                    <AccordionTrigger>
                      <CellContent>
                        <CellTitle>{monthDisplay}</CellTitle>
                      </CellContent>
                      <CellAction>
                        <Badge>{dates.length}</Badge>
                      </CellAction>
                    </AccordionTrigger>
                    <AccordionContent className="p-0">
                      {dates.map(({ key, display, transactionIds }) => (
                        <Cell
                          key={key}
                          separator
                          tone="primary"
                          className="pl-[61px]"
                          render={
                            <button
                              type="button"
                              onClick={() => {
                                hapticFeedback.impactOccurred.ifAvailable(
                                  "medium"
                                );
                                onOpenChange(false);
                                onDateSelect(transactionIds);
                              }}
                            />
                          }
                        >
                          <CellContent>
                            <CellTitle>{display}</CellTitle>
                          </CellContent>
                        </Cell>
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </SectionContent>
          </Section>
        )}
      </DrawerBody>
    </TelegramDrawer>
  );
};

export default TransactionFiltersModal;
