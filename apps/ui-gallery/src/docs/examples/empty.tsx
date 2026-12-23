import { Button } from "@repo/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyMedia,
  EmptyTitle,
} from "@repo/ui/components/empty";

export default function Example() {
  return (
    <Empty>
      <EmptyMedia>🍌</EmptyMedia>
      <EmptyTitle>No expenses yet</EmptyTitle>
      <EmptyDescription>
        Add the first one and it shows up here.
      </EmptyDescription>
      <EmptyContent>
        <Button>Add expense</Button>
      </EmptyContent>
    </Empty>
  );
}
