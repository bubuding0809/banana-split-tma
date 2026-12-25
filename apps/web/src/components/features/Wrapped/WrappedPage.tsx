import { useNavigate } from "@tanstack/react-router";
import {
  hapticFeedback,
  initData,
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
import { type Slide, type Tone, wrappedSlides } from "./wrappedCopy";

/** Its own colors, not those of the Telegram theme, like the shared picture. */
const TONES: Record<Tone, { page: `#${string}`; className: string }> = {
  banana: { page: "#ffd83d", className: "bg-[#ffd83d] text-[#1d1a12]" },
  ink: { page: "#1d1a12", className: "bg-[#1d1a12] text-[#ffd83d]" },
  paper: { page: "#fffdf5", className: "bg-[#fffdf5] text-[#1d1a12]" },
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
    <div aria-hidden className="mt-10 flex h-36 gap-1.5">
      {months.map((bills, index) => (
        <div key={index} className="flex flex-1 flex-col gap-1.5">
          <div className="flex flex-1 items-end">
            <div
              className={cn(
                "w-full rounded-t-[3px]",
                bills === max ? "bg-[#ffc400]" : "bg-[#1d1a12]/15"
              )}
              style={{ height: bills ? `${(bills / max) * 100}%` : 2 }}
            />
          </div>
          <span className="text-caption text-center opacity-60">
            {"JFMAMJJASOND"[index]}
          </span>
        </div>
      ))}
    </div>
  );
};

const FactSlide = ({ slide }: { slide: Slide }) => (
  <div className="starting:translate-y-3 starting:opacity-0 ease-ios pointer-events-none flex flex-1 flex-col justify-center transition duration-500 motion-reduce:transition-none">
    <p className="text-body font-semibold">{slide.label}</p>
    <p
      className={cn(
        "wrap-anywhere mt-3 line-clamp-4 pb-[0.2em] font-extrabold tracking-tight",
        valueSize(slide.value),
        // After the size, which would reset it.
        "leading-none"
      )}
    >
      {slide.value}
    </p>
    <p className="text-heading wrap-anywhere text-pretty font-medium">
      {slide.line}
    </p>
    {slide.note && (
      <p className="text-callout wrap-anywhere mt-4 opacity-70">{slide.note}</p>
    )}
    {slide.months && <MonthBars months={slide.months} />}
  </div>
);

const Story = ({ data }: { data: Wrapped }) => {
  const myId = useSignal(initData.user)?.id ?? 0;
  const isFullscreen = useSignal(viewport.isFullscreen);
  const themeColor = useSignal(themeParams.secondaryBackgroundColor);
  const slides = useMemo(() => wrappedSlides(data, myId), [data, myId]);
  const [index, setIndex] = useState(0);

  const steps = slides.length + 1;
  const slide = slides.at(index);
  const { page, className } = TONES[slide?.tone ?? "banana"];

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
    return <LoadingScreen>Adding up your year...</LoadingScreen>;
  if (!data.wrapped)
    return (
      <MessageScreen
        sticker="bananaShrug"
        title={`A quiet ${data.year}`}
        description="You split fewer than five bills, which is too few to sum up."
      />
    );
  return <Story data={data.wrapped} />;
};

export default WrappedPage;
