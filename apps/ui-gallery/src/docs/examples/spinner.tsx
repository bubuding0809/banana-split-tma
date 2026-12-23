import { Spinner } from "@repo/ui/components/spinner";

export default function Example() {
  return (
    <div className="flex justify-center p-10">
      <Spinner aria-label="Loading balances" />
    </div>
  );
}
