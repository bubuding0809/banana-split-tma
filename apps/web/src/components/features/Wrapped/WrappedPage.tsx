import { useNavigate } from "@tanstack/react-router";
import {
  hapticFeedback,
  miniApp,
  themeParams,
  useSignal,
  viewport,
} from "@telegram-apps/sdk-react";
import { useEffect, useMemo, useState } from "react";
import LoadErrorScreen from "@/components/telegram/LoadErrorScreen";
import LoadingScreen from "@/components/telegram/LoadingScreen";
import MessageScreen from "@/components/telegram/MessageScreen";
import { useBackButton } from "@/hooks/useBackButton";
import { cn } from "@/utils/cn";
import { trpc } from "@/utils/trpc";
import ReceiptSlide from "./ReceiptSlide";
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

/** Telegram then draws the clock and its own buttons in a color that suits. */
const paintTelegram = (color: `#${string}`) => {
  if (
    miniApp.setHeaderColor.isAvailable() &&
    miniApp.setHeaderColor.supports.rgb()
  )
    miniApp.setHeaderColor(color);
  miniApp.setBackgroundColor.ifAvailable(color);
  miniApp.setBottomBarColor.ifAvailable(color);
};

/** Big, but a long group name still has to fit. */
const valueSize = (value: string) => {
  const { length } = [...value];
  if (length <= 5) return "text-[length:min(112px,28vw)]";
  if (length <= 8) return "text-[length:min(72px,18vw)]";
  if (length <= 14) return "text-[length:min(52px,13vw)]";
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
              className={cn(
                "w-full rounded-t-[3px] bg-current",
                expenses < max && "opacity-35"
              )}
              style={{ height: expenses ? `${(expenses / max) * 100}%` : 2 }}
            />
          </div>
          <span className="text-caption text-center font-semibold">
            {"JFMAMJJASOND"[index]}
          </span>
        </div>
      ))}
    </div>
  );
};

const FactBars = ({ bars, color }: { bars: Bar[]; color: string }) => (
  <div className="text-callout mt-6 grid gap-2.5 font-semibold">
    {bars.map(({ label, size, value }, index) => (
      <div
        key={index}
        className="grid grid-cols-[6em_1fr_4.5em] items-center gap-2.5"
      >
        <span className="truncate">{label}</span>
        <span
          className={cn("h-5.5 min-w-1 rounded-[4px]", color)}
          style={{ width: `${size * 100}%` }}
        />
        <span className="text-right tabular-nums">{value}</span>
      </div>
    ))}
  </div>
);

const FactSlide = ({ slide }: { slide: Slide }) => (
  <div className="starting:translate-y-3 starting:opacity-0 ease-ios pointer-events-none flex flex-1 flex-col justify-center transition duration-500 motion-reduce:transition-none">
    <p className="text-callout font-semibold opacity-75">{slide.label}</p>
    {slide.value && (
      <p
        className={cn(
          "wrap-anywhere mt-2 line-clamp-4 pb-[0.12em] font-black tracking-tight",
          valueSize(slide.value),
          // After the size, which would reset it.
          "leading-none"
        )}
      >
        {slide.value}
      </p>
    )}
    <p className="wrap-anywhere mt-1 line-clamp-4 text-balance text-[length:min(34px,8vw)] font-extrabold leading-[1.1]">
      {slide.headline}
    </p>
    {!!slide.figures?.length && (
      <dl className="mt-6 flex gap-4">
        {slide.figures.map(([label, value]) => (
          <div
            key={label}
            className="flex-1 border-t-[3px] border-current pt-2"
          >
            <dt className="text-footnote">{label}</dt>
            <dd className="text-[length:min(30px,7vw)] font-black leading-tight">
              {value}
            </dd>
          </div>
        ))}
      </dl>
    )}
    {slide.line && (
      <p className="text-body wrap-anywhere mt-4 text-pretty opacity-90">
        {slide.line}
      </p>
    )}
    {slide.bars && <FactBars bars={slide.bars} color={BARS[slide.tone]} />}
    {slide.months && <MonthBars months={slide.months} />}
    {slide.note && (
      <p className="text-footnote mt-5 opacity-60">{slide.note}</p>
    )}
  </div>
);

const Story = ({ data }: { data: Wrapped }) => {
  const isFullscreen = useSignal(viewport.isFullscreen);
  const themeColor = useSignal(themeParams.secondaryBackgroundColor);
  const slides = useMemo(() => wrappedSlides(data), [data]);
  const [index, setIndex] = useState(0);

  const steps = slides.length + 1;
  const slide = slides.at(index);
  const { page, className } = TONES[slide?.tone ?? "ink"];

  const go = (to: number) => {
    if (to < 0 || to >= steps) return;
    hapticFeedback.selectionChanged.ifAvailable();
    setIndex(to);
  };

  useEffect(() => paintTelegram(page), [page]);
  // Only on the way out. Between slides it would flash.
  useEffect(
    () => () => {
      if (themeColor) paintTelegram(themeColor);
    },
    [themeColor]
  );

  return (
    <main
      className={cn(
        "fixed inset-0 z-30 flex select-none flex-col px-6 transition-colors duration-300",
        "pb-[max(24px,env(safe-area-inset-bottom))]",
        isFullscreen ? "pt-26" : "pt-4",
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
            className={cn(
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
        className={cn(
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

      <div aria-live="polite" className="flex min-h-0 flex-1 flex-col">
        {slide ? (
          <FactSlide key={slide.id} slide={slide} />
        ) : (
          <ReceiptSlide data={data} />
        )}
      </div>
      {index === 0 && (
        <p className="text-callout pointer-events-none text-center opacity-70">
          Tap to continue
        </p>
      )}
    </main>
  );
};

const WrappedPage = () => {
  const navigate = useNavigate();
  const { data, error, status, isFetching, refetch } =
    trpc.wrapped.getMyWrapped.useQuery(undefined, { staleTime: Infinity });

  useBackButton(() => {
    hapticFeedback.impactOccurred.ifAvailable("light");
    void navigate({ to: "/chat" });
  });

  if (status === "error")
    return (
      <LoadErrorScreen
        error={error}
        retrying={isFetching}
        onRetry={() => void refetch()}
      />
    );
  if (status === "pending")
    return <LoadingScreen>Peeling your year...</LoadingScreen>;
  if (!data.wrapped)
    return (
      <MessageScreen
        sticker="bananaShrug"
        title={`A quiet ${data.year}`}
        description="There is too little in it to look back on."
      />
    );
  return <Story data={data.wrapped} />;
};

export default WrappedPage;
