import type { ReactNode } from "react";
import {
  Cell,
  CellAction,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { IconTile, type IconTileColor } from "@repo/ui/components/icon-tile";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Switch } from "@repo/ui/components/switch";

interface SwitchRowProps {
  color: IconTileColor;
  icon: ReactNode;
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  loading?: boolean;
  disabled?: boolean;
}

export default function SwitchRow({
  color,
  icon,
  label,
  checked,
  onCheckedChange,
  loading = false,
  disabled = false,
}: SwitchRowProps) {
  return (
    <Cell render={<label />}>
      <CellMedia>
        <IconTile color={color}>{icon}</IconTile>
      </CellMedia>
      <CellContent>
        <CellTitle>{label}</CellTitle>
      </CellContent>
      <CellAction>
        {loading ? (
          <Skeleton className="android:my-0 android:h-5 android:w-[37px] -my-[3px] h-7 w-[63px] rounded-full" />
        ) : (
          <Switch
            checked={checked}
            onCheckedChange={onCheckedChange}
            disabled={disabled}
          />
        )}
      </CellAction>
    </Cell>
  );
}
