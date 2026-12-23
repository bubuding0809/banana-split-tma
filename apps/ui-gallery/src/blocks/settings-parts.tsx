import type { ReactNode } from "react";
import { CheckIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@repo/ui/components/alert-dialog";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import {
  Cell,
  CellAction,
  CellChevron,
  CellContent,
  CellDescription,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import type { Person } from "./data";

export const PersonAvatar = ({
  person,
  size,
}: {
  person: Person;
  size?: number;
}) => (
  <Avatar size={size}>
    <AvatarFallback seed={person.id}>{person.short}</AvatarFallback>
  </Avatar>
);

/** A tappable row: icon, title, current value, chevron. */
export const LinkRow = ({
  icon,
  color,
  title,
  description,
  value,
  onClick,
}: {
  icon?: ReactNode;
  color?: IconTileColor;
  title: ReactNode;
  description?: ReactNode;
  value?: ReactNode;
  onClick: () => void;
}) => (
  <Cell render={<button type="button" />} onClick={onClick}>
    {icon && (
      <CellMedia>
        <IconTile color={color}>{icon}</IconTile>
      </CellMedia>
    )}
    <CellContent>
      <CellTitle>{title}</CellTitle>
      {description && <CellDescription>{description}</CellDescription>}
    </CellContent>
    {value !== undefined && <CellAction>{value}</CellAction>}
    <CellChevron />
  </Cell>
);

/** An accent-colored row that does something, like "Generate new token". */
export const ActionRow = ({
  icon,
  children,
  onClick,
}: {
  icon: ReactNode;
  children: ReactNode;
  onClick: () => void;
}) => (
  <Cell tone="primary" render={<button type="button" />} onClick={onClick}>
    <CellMedia>{icon}</CellMedia>
    <CellContent>
      <CellTitle>{children}</CellTitle>
    </CellContent>
  </Cell>
);

export const EmojiMedia = ({ children }: { children: string }) => (
  <CellMedia aria-hidden variant="emoji">
    {children}
  </CellMedia>
);

export const CURRENCIES = [
  { flag: "🇸🇬", code: "SGD", name: "Singapore Dollar", symbol: "S$" },
  { flag: "🇯🇵", code: "JPY", name: "Japanese Yen", symbol: "¥" },
  { flag: "🇺🇸", code: "USD", name: "US Dollar", symbol: "$" },
  { flag: "🇪🇺", code: "EUR", name: "Euro", symbol: "€" },
  { flag: "🇬🇧", code: "GBP", name: "British Pound", symbol: "£" },
  { flag: "🇲🇾", code: "MYR", name: "Malaysian Ringgit", symbol: "RM" },
  { flag: "🇹🇭", code: "THB", name: "Thai Baht", symbol: "฿" },
  { flag: "🇦🇺", code: "AUD", name: "Australian Dollar", symbol: "A$" },
  { flag: "🇭🇰", code: "HKD", name: "Hong Kong Dollar", symbol: "HK$" },
  { flag: "🇮🇩", code: "IDR", name: "Indonesian Rupiah", symbol: "Rp" },
  { flag: "🇰🇷", code: "KRW", name: "South Korean Won", symbol: "₩" },
  { flag: "🇹🇼", code: "TWD", name: "New Taiwan Dollar", symbol: "NT$" },
  { flag: "🇻🇳", code: "VND", name: "Vietnamese Dong", symbol: "₫" },
] as const;
type Currency = (typeof CURRENCIES)[number];
export const currencyOf = (code: string): Currency =>
  CURRENCIES.find((currency) => currency.code === code) ?? CURRENCIES[0];

export const CurrencyRow = ({
  currency,
  selected = false,
  onClick,
}: {
  currency: Currency;
  selected?: boolean;
  onClick?: () => void;
}) => (
  <Cell
    className="min-h-[58px] py-[9px]"
    render={onClick && <button type="button" />}
    onClick={onClick}
  >
    <EmojiMedia>{currency.flag}</EmojiMedia>
    <CellContent>
      <CellTitle>{currency.name}</CellTitle>
      <CellDescription>
        {currency.code} · {currency.symbol}
      </CellDescription>
    </CellContent>
    {selected && (
      <CellAction className="text-primary">
        <CheckIcon
          role="img"
          aria-label="Selected"
          className="size-[22px]"
          strokeWidth={2.4}
        />
      </CellAction>
    )}
  </Cell>
);

export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  action,
  destructive = false,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  action: string;
  destructive?: boolean;
  onConfirm: () => void;
}) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>{description}</AlertDialogDescription>
      <AlertDialogFooter>
        <AlertDialogCancel>Cancel</AlertDialogCancel>
        <AlertDialogAction
          variant={destructive ? "destructive" : "default"}
          onClick={onConfirm}
        >
          {action}
        </AlertDialogAction>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
);
