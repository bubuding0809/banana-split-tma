import { Progress } from "@repo/ui/components/progress";

export default function Example() {
  return (
    <div className="p-4">
      <Progress value={62} aria-label="Importing expenses" />
    </div>
  );
}
