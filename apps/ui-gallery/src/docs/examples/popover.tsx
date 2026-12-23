import { InfoIcon } from "lucide-react";
import { Button } from "@repo/ui/components/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/popover";

export default function Example() {
  return (
    <div className="flex justify-center pt-32">
      <Popover>
        <PopoverTrigger
          render={
            <Button variant="glass" size="icon" aria-label="About this total" />
          }
        >
          <InfoIcon className="size-[21px]" />
        </PopoverTrigger>
        <PopoverContent>
          We convert everything using today&apos;s rate.
        </PopoverContent>
      </Popover>
    </div>
  );
}
