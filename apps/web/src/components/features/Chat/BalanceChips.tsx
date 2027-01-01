import { hapticFeedback } from "@telegram-apps/sdk-react";
import { ArrowRight, Check, SlidersHorizontal } from "lucide-react";
import {
  type ComponentProps,
  createContext,
  type ReactNode,
  use,
  useMemo,
  useState,
} from "react";
import { createPortal } from "react-dom";
import {
  Cell,
  CellAction,
  CellCaption,
  CellChevron,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { DrawerBody } from "@repo/ui/components/drawer";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { Spinner } from "@repo/ui/components/spinner";
import { Switch } from "@repo/ui/components/switch";
import { cn } from "@repo/ui/lib/utils";
import TelegramDrawer from "@/components/telegram/TelegramDrawer";

const LOOK =
  "ease-ios relative h-[34px] flex-none rounded-full transition-[background-color,box-shadow,scale] duration-200 before:absolute before:-inset-y-[5px] before:inset-x-0 active:scale-[0.97] motion-reduce:transition-none";
const RAISED =
  "bg-card ring-foreground/10 dark:bg-muted shadow-[0_1px_3px_rgb(0_0_0/0.06)] ring-1 dark:ring-0";

interface BalanceChipProps extends Omit<ComponentProps<"button">, "color"> {
  color: IconTileColor;
  icon: ReactNode;
  /** One word. What it does, or what is true once it is `done`. */
  name: string;
  /** What it makes of what, like 4 payments and 3. Only before it is done. */
  change?: [from: ReactNode, to: ReactNode];
  /** What a tap does once it is done, when that is not clear. */
  action?: string;
  done?: boolean;
  busy?: boolean;
}

const BalanceChip = ({
  color,
  icon,
  name,
  change,
  action,
  done = false,
  busy = false,
  className,
  ...props
}: BalanceChipProps) => (
  <button
    type="button"
    data-slot="balance-chip"
    disabled={busy}
    className={cn(
      LOOK,
      "text-footnote flex items-center gap-1.5 pl-[5px] pr-3 font-medium",
      done ? "bg-primary/10" : RAISED,
      className
    )}
    {...props}
  >
    <IconTile
      color={done ? "blue" : color}
      className="size-6 rounded-full [&>svg]:size-3.5"
    >
      {busy ? <Spinner /> : done ? <Check strokeWidth={3.5} /> : icon}
    </IconTile>
    {name}
    {!done && change && (
      <span className="text-muted-foreground flex items-center gap-0.5 tabular-nums">
        {change[0]}
        <ArrowRight aria-label="to" className="size-3" strokeWidth={2.5} />
        {change[1]}
      </span>
    )}
    {done && action && <span className="text-primary">{action}</span>}
  </button>
);

/** Where the rows go, in the drawer with all options. */
const DrawerContext = createContext<{
  rows: HTMLElement | null;
  close: () => void;
} | null>(null);

interface BalanceOptionProps {
  color: IconTileColor;
  icon: ReactNode;
  title: string;
  caption?: string;
  /** For an option that stays on, or not. Gives it a switch. */
  isOn?: boolean;
  /** Instead of the chevron, like "Undo". */
  action?: string;
  disabled?: boolean;
  busy?: boolean;
  /** What it does right away. Most options open their own drawer. */
  onSelect: () => void;
  /** Left out while it would not change anything. */
  chip?: Pick<BalanceChipProps, "name" | "change" | "done">;
}

/**
 * One thing to do with the balances. In `BalanceChips` it is a row in the
 * drawer, and a chip while it is of use. Elsewhere it is only the row.
 */
export const BalanceOption = ({
  color,
  icon,
  title,
  caption,
  isOn,
  action,
  disabled = false,
  busy = false,
  onSelect,
  chip,
}: BalanceOptionProps) => {
  const drawer = use(DrawerContext);
  const select = () => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    drawer?.close();
    onSelect();
  };
  const off = disabled || busy;

  const row = (
    <Cell
      render={
        isOn === undefined ? (
          <button type="button" disabled={off} onClick={select} />
        ) : (
          <label />
        )
      }
    >
      <CellMedia>
        <IconTile color={color}>{icon}</IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>{title}</CellTitle>
        {caption && <CellCaption>{caption}</CellCaption>}
      </CellContent>
      {isOn !== undefined && (
        <CellAction>
          <Switch aria-label={title} checked={isOn} onCheckedChange={select} />
        </CellAction>
      )}
      {isOn === undefined && action && (
        <CellAction className="text-primary">{action}</CellAction>
      )}
      {isOn === undefined && !action && !disabled && <CellChevron />}
    </Cell>
  );

  if (!drawer) return row;
  return (
    <>
      {chip && (
        <BalanceChip
          {...chip}
          color={color}
          icon={icon}
          action={action}
          busy={busy}
          onClick={select}
        />
      )}
      {drawer.rows && createPortal(row, drawer.rows)}
    </>
  );
};

interface BalanceChipsProps {
  /** Any number of `BalanceOption`s. */
  children: ReactNode;
  /** It is known which ones are of use. Before that nothing shows. */
  isReady: boolean;
  /** Under the options in the drawer. */
  note?: string;
}

/**
 * What can be done with the balances, in the place of the filters in
 * Transactions. It starts with a button for all options. Without any chips that
 * button goes next to the heading below, so that the row takes no room.
 */
const BalanceChips = ({ children, isReady, note }: BalanceChipsProps) => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<HTMLElement | null>(null);
  const context = useMemo(
    () => ({ rows, close: () => setOpen(false) }),
    [rows]
  );

  return (
    <DrawerContext value={context}>
      <div
        role="group"
        aria-label="Balance options"
        className={cn(
          "has-data-[slot=balance-chip]:bg-background relative z-10 flex gap-2 px-4 pt-px transition-opacity duration-300",
          "has-data-[slot=balance-chip]:sticky has-data-[slot=balance-chip]:top-0 has-data-[slot=balance-chip]:mb-3 has-data-[slot=balance-chip]:overflow-x-auto has-data-[slot=balance-chip]:pb-2.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
          "not-has-data-[slot=balance-chip]:h-1.5 not-has-data-[slot=balance-chip]:justify-end",
          !isReady && "opacity-0"
        )}
        inert={!isReady}
      >
        <button
          type="button"
          aria-label="All balance options"
          aria-haspopup="dialog"
          onClick={() => {
            hapticFeedback.impactOccurred.ifAvailable("light");
            setOpen(true);
          }}
          className={cn(LOOK, RAISED, "grid w-[34px] place-items-center")}
        >
          <SlidersHorizontal className="size-4" />
        </button>
        {children}
      </div>
      <TelegramDrawer
        open={open}
        onOpenChange={setOpen}
        title="Balance options"
      >
        <DrawerBody>
          <Section className="mb-4">
            <SectionContent ref={setRows} />
          </Section>
          {note && (
            <p className="text-callout text-muted-foreground mx-8 mb-1 text-balance text-center">
              {note}
            </p>
          )}
        </DrawerBody>
      </TelegramDrawer>
    </DrawerContext>
  );
};

export default BalanceChips;
