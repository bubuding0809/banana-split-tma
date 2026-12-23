import { FloatingBar } from "@repo/ui/components/floating-bar";

export default function Example() {
  return (
    <FloatingBar render={<button type="button" />}>
      <span className="font-semibold">December</span>
      <span className="text-destructive font-semibold">$192.11</span>
    </FloatingBar>
  );
}
