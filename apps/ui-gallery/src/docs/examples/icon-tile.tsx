import { BellIcon, FolderIcon, PhoneIcon, StarIcon } from "lucide-react";
import { IconTile } from "@repo/ui/components/icon-tile";

export default function Example() {
  return (
    <div className="flex gap-3 p-4">
      <IconTile color="red">
        <BellIcon />
      </IconTile>
      <IconTile color="orange">
        <StarIcon />
      </IconTile>
      <IconTile color="green">
        <PhoneIcon />
      </IconTile>
      <IconTile color="cyan">
        <FolderIcon />
      </IconTile>
    </div>
  );
}
