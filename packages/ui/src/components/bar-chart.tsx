import { type CSSProperties, useState } from "react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@repo/ui/components/popover";
import { cn } from "@repo/ui/lib/utils";

interface BarChartDatum {
  key: string;
  label: string;
  value: number;
}

interface BarChartProps<T extends BarChartDatum> {
  data: readonly T[];
  /** Horizontal suits names. Vertical suits dates. */
  orientation?: "horizontal" | "vertical";
  formatValue: (value: number) => string;
  /** Extra line in the popup and the bar's name, e.g. "3 expenses, 24%". */
  getDetail?: (datum: T) => string;
  className?: string;
  "aria-label": string;
}

const MIN_PERCENT = 2;

/** One series. Tap a bar for its value. */
function BarChart<T extends BarChartDatum>({
  data,
  orientation = "horizontal",
  formatValue,
  getDetail,
  className,
  "aria-label": label,
}: BarChartProps<T>) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(0, ...data.map(({ value }) => value));
  if (max <= 0) return null;

  const horizontal = orientation === "horizontal";
  const peak = data.findIndex(({ value }) => value === max);
  const last = data.length - 1;
  const showTick = (index: number) =>
    data.length <= 7 ||
    index === 0 ||
    index === last ||
    index === Math.floor(last / 2);

  return (
    <div
      data-slot="bar-chart"
      data-orientation={orientation}
      role="group"
      aria-label={label}
      className={cn(
        horizontal ? "flex flex-col py-2" : "flex px-2 pb-3 pt-3.5",
        className
      )}
    >
      {data.map((datum, index) => {
        const size =
          datum.value > 0
            ? Math.max((datum.value / max) * 100, MIN_PERCENT)
            : 0;
        const detail = getDetail?.(datum);
        const style = { "--bar-size": `${size}%` } as CSSProperties;
        const value = formatValue(datum.value);
        return (
          <Popover
            key={datum.key}
            open={active === datum.key}
            onOpenChange={(open) =>
              setActive((current) =>
                open ? datum.key : current === datum.key ? null : current
              )
            }
          >
            <PopoverTrigger
              data-slot="bar-chart-bar"
              aria-label={[datum.label, value, detail]
                .filter(Boolean)
                .join(", ")}
              style={style}
              className={cn(
                "focus-visible:bg-press cursor-pointer outline-none transition-opacity duration-200",
                active !== null && active !== datum.key && "opacity-40",
                horizontal
                  ? "flex min-h-11 w-full flex-col justify-center gap-[5px] px-4"
                  : "min-w-0 flex-1"
              )}
            >
              {horizontal ? (
                <>
                  <span className="text-callout flex w-full justify-between gap-3">
                    <span className="truncate">{datum.label}</span>
                    <span className="text-muted-foreground flex-none tabular-nums">
                      {value}
                    </span>
                  </span>
                  <span className="bg-muted block h-2 w-full overflow-hidden rounded-full">
                    <span
                      data-slot="bar-chart-mark"
                      className="bg-primary ease-ios animate-ui-grow-x w-(--bar-size) block h-full origin-left rounded-r-full transition-[width] duration-500"
                    />
                  </span>
                </>
              ) : (
                <>
                  <span className="border-border flex h-40 items-end justify-center border-b-[0.5px] pt-5">
                    <span
                      data-slot="bar-chart-mark"
                      className="bg-primary ease-ios animate-ui-grow-y h-(--bar-size) relative w-[min(24px,70%)] origin-bottom rounded-t-[4px] transition-[height] duration-500"
                    >
                      {index === peak && (
                        <span
                          className={cn(
                            "text-caption absolute bottom-full mb-[3px] whitespace-nowrap font-medium",
                            index === 0
                              ? "left-0"
                              : index === last
                                ? "right-0"
                                : "left-1/2 -translate-x-1/2"
                          )}
                        >
                          {value}
                        </span>
                      )}
                    </span>
                  </span>
                  <span className="text-muted-foreground mt-1.5 block h-4 whitespace-nowrap text-center text-[12px] leading-4">
                    {showTick(index) && datum.label}
                  </span>
                </>
              )}
            </PopoverTrigger>
            <PopoverContent
              aria-label={datum.label}
              className="flex flex-col px-4 py-2.5"
            >
              <span className="text-caption">{datum.label}</span>
              <span className="text-body font-semibold">{value}</span>
              {detail && (
                <span className="text-caption text-muted-foreground">
                  {detail}
                </span>
              )}
            </PopoverContent>
          </Popover>
        );
      })}
    </div>
  );
}

export { BarChart, type BarChartDatum, type BarChartProps };
