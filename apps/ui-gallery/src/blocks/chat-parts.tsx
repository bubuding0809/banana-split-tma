import { Separator } from "@repo/ui/components/separator";
import type { ReactNode } from "react";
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
import { Button } from "@repo/ui/components/button";
import {
  Cell,
  CellAside,
  CellContent,
  CellCaption,
  CellLabel,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { Section, SectionContent } from "@repo/ui/components/section";
import { useSnackbar } from "@repo/ui/components/snackbar";
import { cn } from "@repo/ui/lib/utils";
import { type Balance, BASE, flag, orBase } from "./chat-store";
import { category, fmt, person } from "./data";

export const firstName = (id: string) => person(id).name.split(" ")[0] ?? "";
export const categoryOf = (id: string | null) =>
  id && id !== "none" ? category(id) : { emoji: "❓", title: "Uncategorized" };
export const toneClass = (amount: number) =>
  amount < 0
    ? "text-destructive"
    : amount > 0
      ? "text-success"
      : "text-muted-foreground";

/** For `render`: a row that does something. */
export const tap = (onClick: () => void) => (
  <button type="button" onClick={onClick} />
);

export const Face = ({ id, size }: { id: string; size?: number }) => (
  <Avatar size={size}>
    <AvatarFallback seed={id}>{person(id).short}</AvatarFallback>
  </Avatar>
);

export const RowEmoji = ({ children }: { children: ReactNode }) => (
  <EmojiTile size="sm" className="bg-transparent text-[23px]">
    {children}
  </EmojiTile>
);

export const Nothing = ({ children }: { children: ReactNode }) => (
  <p className="text-callout text-muted-foreground grid min-h-16 place-items-center p-4 text-center">
    {children}
  </p>
);

export const VerticalLine = ({ className }: { className?: string }) => (
  <Separator orientation="vertical" className={cn("flex-none", className)} />
);

// A banana with a mood emoji.
export const Sticker = ({ mood, large }: { mood: string; large?: boolean }) => (
  <span
    aria-hidden
    className={cn(
      "relative grid place-items-center leading-none",
      large ? "size-36 text-[106px]" : "size-[88px] text-[65px]"
    )}
  >
    🍌
    <span
      className={cn(
        "absolute bottom-0 right-0",
        large ? "text-[52px]" : "text-[32px]"
      )}
    >
      {mood}
    </span>
  </span>
);

export const Money = ({
  balance: { amount, currency },
  withFlag,
}: {
  balance: Balance;
  withFlag?: boolean;
}) => (
  <span className="flex flex-wrap items-baseline gap-x-1.5 tabular-nums">
    {withFlag && <span>{flag(currency)}</span>}
    <span className={cn("font-medium", toneClass(amount))}>
      {fmt(amount, currency)}
    </span>
    {currency !== BASE && (
      <span className="text-footnote text-muted-foreground">
        {orBase(Math.abs(amount), currency)}
      </span>
    )}
  </span>
);

export const Total = ({
  children,
  label = "Total",
  className,
}: {
  children: ReactNode;
  label?: string;
  className?: string;
}) => (
  <CellAside>
    <span className={cn("font-semibold", className)}>{children}</span>
    <span className="text-caption text-muted-foreground">{label}</span>
  </CellAside>
);

/** Avatar row with a small gray line above the title. */
export const PersonRow = ({
  media,
  top,
  title,
  description,
  aside,
  onClick,
}: {
  media: ReactNode;
  top: ReactNode;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  onClick?: () => void;
}) => (
  <Cell render={onClick && tap(onClick)}>
    <CellMedia variant="avatar">{media}</CellMedia>
    <CellContent>
      <CellLabel className="text-muted-foreground">{top}</CellLabel>
      <CellTitle>{title}</CellTitle>
      {description && <CellCaption>{description}</CellCaption>}
    </CellContent>
    {aside}
  </Cell>
);

export const Confirm = ({
  open,
  onOpenChange,
  title,
  text,
  action,
  destructive,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  text: string;
  action: string;
  destructive?: boolean;
  onConfirm: () => void;
}) => (
  <AlertDialog open={open} onOpenChange={onOpenChange}>
    <AlertDialogContent>
      <AlertDialogTitle>{title}</AlertDialogTitle>
      <AlertDialogDescription>{text}</AlertDialogDescription>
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

const QR_MODULES = Array.from({ length: 21 * 21 }, (_, index) => ({
  x: index % 21,
  y: Math.floor(index / 21),
})).filter(({ x, y }) => (x * 7 + y * 13 + ((x * y) % 5) * 3) % 7 < 3);

// The real app draws this with qrcode.react. This one has no finder patterns, so nothing can scan it.
const SampleQr = () => (
  <svg
    viewBox="-2 -2 25 25"
    role="img"
    aria-label="Sample QR code, not scannable"
    className="size-[184px] rounded-[16px] bg-white"
  >
    <g className="fill-neutral-400">
      {QR_MODULES.map(({ x, y }) => (
        <rect
          key={`${x}-${y}`}
          x={x + 0.15}
          y={y + 0.15}
          width=".7"
          height=".7"
          rx=".22"
        />
      ))}
    </g>
    <rect
      x="1"
      y="7.4"
      width="19"
      height="6.2"
      rx="3.1"
      className="fill-white"
    />
    <text
      x="10.5"
      y="11.6"
      textAnchor="middle"
      fontSize="3.1"
      fontWeight="700"
      className="fill-neutral-600"
    >
      SAMPLE QR
    </text>
  </svg>
);

export const PayNow = () => {
  const { show } = useSnackbar();
  return (
    <Section>
      <SectionContent className="flex flex-col items-center px-6 pb-1.5 pt-5 text-center">
        <SampleQr />
        <p className="text-footnote text-muted-foreground mt-3">
          Scan with any Singapore banking app to pay via PayNow
        </p>
        <Button
          variant="ghost"
          size="toolbar"
          onClick={() => show({ title: "QR code saved" })}
        >
          Save QR Code
        </Button>
      </SectionContent>
    </Section>
  );
};
