import { useEffect, useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import type { Wrapped } from "./types";
import { type Bar, type Slide, type Tone, wrappedSlides } from "./wrappedCopy";

/** Its own colors, not those of the Telegram theme, like the shared picture. */
const TONES: Record<Tone, { page: `#${string}`; className: string }> = {
  banana: { page: "#ffe135", className: "bg-[#ffe135] text-[#1c1606]" },
  ink: { page: "#1c1606", className: "bg-[#1c1606] text-[#fff8d6]" },
  brown: { page: "#5a3e12", className: "bg-[#5a3e12] text-[#fff8d6]" },
  green: { page: "#2f7d32", className: "bg-[#2f7d32] text-[#f3ffe9]" },
  cream: { page: "#fff8d6", className: "bg-[#fff8d6] text-[#1c1606]" },
};

/** Bars stand out in banana, except where the page is nearly that color. */
const BARS: Record<Tone, string> = {
  banana: "bg-[#1c1606]",
  ink: "bg-[#ffe135]",
  brown: "bg-[#ffe135]",
  green: "bg-[#f3ffe9]",
  cream: "bg-[#5a3e12]",
};

/** Big, but a long group name still has to fit. */
const valueSize = (value: string) => {
  const { length } = [...value];
  if (length <= 5) return "text-[length:min(112px,32cqw)]";
  if (length <= 8) return "text-[length:min(72px,20cqw)]";
  if (length <= 14) return "text-[length:min(52px,14.5cqw)]";
  return "text-[40px]";
};

const MonthBars = ({ months }: { months: number[] }) => {
  const max = Math.max(...months);
  return (
    <div aria-hidden className="mt-8 flex h-32 gap-1">
      {months.map((expenses, index) => (
        <div key={index} className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-1 items-end">
            <div
              className={clsx(
                "w-full rounded-t-[3px] bg-current",
                expenses < max && "opacity-35"
              )}
              style={{ height: expenses ? `${(expenses / max) * 100}%` : 2 }}
            />
          </div>
          <span className="text-center text-[13px] font-semibold leading-4">
            {"JFMAMJJASOND"[index]}
          </span>
        </div>
      ))}
    </div>
  );
};

const FactBars = ({ bars, color }: { bars: Bar[]; color: string }) => (
  <div className="mt-6 grid gap-2.5 text-[15px] font-semibold leading-5">
    {bars.map(({ label, size, value }, index) => (
      <div
        key={index}
        className="grid grid-cols-[6em_1fr_4.5em] items-center gap-2.5"
      >
        <span className="truncate">{label}</span>
        <span
          className={clsx("h-5.5 min-w-1 rounded-[4px]", color)}
          style={{ width: `${size * 100}%` }}
        />
        <span className="text-right tabular-nums">{value}</span>
      </div>
    ))}
  </div>
);

const FactSlide = ({ slide }: { slide: Slide }) => (
  <div className="starting:translate-y-3 starting:opacity-0 pointer-events-none flex flex-1 flex-col justify-center transition duration-500 ease-out motion-reduce:transition-none">
    <p className="text-[15px] font-semibold leading-5 opacity-75">
      {slide.label}
    </p>
    {slide.value && (
      <p
        className={clsx(
          "wrap-anywhere mt-2 line-clamp-4 pb-[0.12em] font-black tracking-tight",
          valueSize(slide.value),
          // After the size, which would reset it.
          "leading-none"
        )}
      >
        {slide.value}
      </p>
    )}
    <p className="wrap-anywhere mt-1 line-clamp-4 text-balance text-[min(34px,9cqw)] font-extrabold leading-[1.1]">
      {slide.headline}
    </p>
    {!!slide.figures?.length && (
      <dl className="mt-6 flex gap-4">
        {slide.figures.map(([label, value]) => (
          <div
            key={label}
            className="flex-1 border-t-[3px] border-current pt-2"
          >
            <dt className="text-[14px] leading-[18px]">{label}</dt>
            <dd className="text-[min(30px,8cqw)] font-black leading-tight">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    )}
    {slide.line && (
      <p className="wrap-anywhere mt-4 text-pretty text-[17px] leading-[22px] opacity-90">
        {slide.line}
      </p>
    )}
    {slide.bars && <FactBars bars={slide.bars} color={BARS[slide.tone]} />}
    {slide.months && <MonthBars months={slide.months} />}
    {slide.note && (
      <p className="mt-5 text-[14px] leading-[18px] opacity-60">{slide.note}</p>
    )}
  </div>
);

interface WrappedDeckProps {
  data: Wrapped;
  /** The last screen. */
  receipt: ReactNode;
  className?: string;
  /** Gets the color of the screen that is showing. */
  onColor?: (color: `#${string}`) => void;
  onStep?: () => void;
}

/**
 * The story. The admin page shows this same one, so it has no Telegram in it,
 * and sizes follow the width of the deck, not that of the window.
 */
const WrappedDeck = ({
  data,
  receipt,
  className,
  onColor,
  onStep,
}: WrappedDeckProps) => {
  const slides = useMemo(() => wrappedSlides(data), [data]);
  const [index, setIndex] = useState(0);

  const steps = slides.length + 1;
  const slide = slides.at(index);
  const tone = TONES[slide?.tone ?? "ink"];

  const go = (to: number) => {
    if (to < 0 || to >= steps) return;
    onStep?.();
    setIndex(to);
  };

  useEffect(() => onColor?.(tone.page), [onColor, tone.page]);

  return (
    <div
      className={clsx(
        "flex select-none flex-col px-6 transition-colors duration-300",
        tone.className,
        className
      )}
      onKeyDown={({ key }) => {
        if (key === "ArrowRight") go(index + 1);
        if (key === "ArrowLeft") go(index - 1);
      }}
    >
      <div aria-hidden className="flex gap-1 pb-4">
        {Array.from({ length: steps }, (_, step) => (
          <span
            key={step}
            className={clsx(
              "h-[3px] flex-1 rounded-full bg-current transition-opacity",
              step > index && "opacity-25"
            )}
          />
        ))}
      </div>

      {/* Tap left or right, like a story. On the receipt only the left edge
          goes back, because the rest is for the picture and its buttons. */}
      <button
        type="button"
        aria-label="Previous"
        disabled={index === 0}
        onClick={() => go(index - 1)}
        className={clsx(
          "absolute inset-y-0 left-0 outline-none",
          slide ? "w-1/3" : "w-6"
        )}
      />
      {slide && (
        <button
          type="button"
          aria-label="Next"
          onClick={() => go(index + 1)}
          className="absolute inset-y-0 right-0 w-2/3 outline-none"
        />
      )}

      <div
        aria-live="polite"
        className="@container flex min-h-0 flex-1 flex-col"
      >
        {slide ? <FactSlide key={slide.id} slide={slide} /> : receipt}
      </div>
      {index === 0 && (
        <p className="pointer-events-none text-center text-[15px] leading-5 opacity-70">
          Tap to continue
        </p>
      )}
    </div>
  );
};

export default WrappedDeck;
