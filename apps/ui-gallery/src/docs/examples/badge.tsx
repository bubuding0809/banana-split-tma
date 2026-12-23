import { Badge } from "@repo/ui/components/badge";

export default function Example() {
  return (
    <div className="flex flex-wrap items-center gap-3 p-4">
      <Badge>4</Badge>
      <Badge variant="muted">128</Badge>
      <Badge size="label" variant="success">
        Settled
      </Badge>
      <Badge size="label" variant="destructive">
        Overdue
      </Badge>
      <Badge size="label" variant="info">
        Weekly
      </Badge>
    </div>
  );
}
