import type { ComponentProps } from "react";
import { Input as InputPrimitive } from "@base-ui/react/input";
import { SearchIcon } from "lucide-react";
import type { PartProps } from "@repo/ui/lib/types";
import { cn } from "@repo/ui/lib/utils";

const fieldClass =
  "caret-primary placeholder:text-muted-foreground/80 aria-invalid:text-destructive aria-invalid:placeholder:text-destructive text-body min-w-0 flex-1 bg-transparent text-inherit outline-none disabled:opacity-40";

/** Borderless, for use inside a `<Cell render={<label />}>`. */
function Input({ className, ...props }: PartProps<typeof InputPrimitive>) {
  return (
    <InputPrimitive
      data-slot="input"
      className={cn(fieldClass, className)}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      rows={3}
      className={cn(fieldClass, "block resize-none", className)}
      {...props}
    />
  );
}

function SearchInput({
  className,
  ...props
}: PartProps<typeof InputPrimitive>) {
  return (
    <label
      data-slot="search-input"
      className={cn(
        "bg-card text-foreground flex h-11 items-center gap-2 rounded-full px-3.5",
        className
      )}
    >
      <SearchIcon
        aria-hidden
        className="text-muted-foreground size-5 flex-none"
      />
      <InputPrimitive
        type="search"
        data-slot="input"
        className={cn(
          fieldClass,
          "[&::-webkit-search-cancel-button]:appearance-none"
        )}
        {...props}
      />
    </label>
  );
}

export { Input, SearchInput, Textarea };
