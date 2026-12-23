import { Quote } from "@repo/ui/components/quote";

export default function Example() {
  return (
    <div className="grid gap-3 p-4">
      <Quote>Past expenses stay when somebody leaves.</Quote>
      <Quote variant="destructive">Settle up before you leave.</Quote>
    </div>
  );
}
