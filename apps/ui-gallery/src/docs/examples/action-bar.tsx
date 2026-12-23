import { ChartColumnIcon, PencilIcon, Trash2Icon } from "lucide-react";
import { ActionBar, ActionBarItem } from "@repo/ui/components/action-bar";

export default function Example() {
  return (
    <ActionBar>
      <ActionBarItem>
        <ChartColumnIcon />
        Charts
      </ActionBarItem>
      <ActionBarItem>
        <PencilIcon />
        Edit
      </ActionBarItem>
      <ActionBarItem variant="destructive">
        <Trash2Icon />
        Delete
      </ActionBarItem>
    </ActionBar>
  );
}
