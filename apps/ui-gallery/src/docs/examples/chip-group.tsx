import { useState } from "react";
import { ChevronDownIcon } from "lucide-react";
import { Chip, ChipButton, ChipGroup } from "@repo/ui/components/chip-group";

export default function Example() {
  const [filters, setFilters] = useState(["mine"]);
  return (
    <ChipGroup
      scroll
      multiple
      className="px-4"
      aria-label="Filters"
      value={filters}
      onValueChange={setFilters}
    >
      <Chip variant="card" value="mine">
        Mine
      </Chip>
      <Chip variant="card" value="payments">
        Payments
      </Chip>
      <ChipButton variant="card">
        Category
        <ChevronDownIcon aria-hidden />
      </ChipButton>
    </ChipGroup>
  );
}
