import { PlusIcon, ShareIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";

export default function Example() {
  return (
    <div className="grid gap-3 p-4">
      <Button>
        <PlusIcon className="size-5" />
        Add expense
      </Button>
      <Button variant="secondary">Pay</Button>
      <Button variant="destructive">Delete</Button>
      <Button variant="ghost">Cancel</Button>
      <Button loading>Saving</Button>
      <Button variant="glass" size="icon" aria-label="Share">
        <ShareIcon className="size-[21px]" />
      </Button>
    </div>
  );
}
