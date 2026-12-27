import { hapticFeedback, useSignal, viewport } from "@telegram-apps/sdk-react";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Cell,
  CellAside,
  CellCaption,
  CellContent,
  CellMedia,
  CellTitle,
} from "@repo/ui/components/cell";
import { EmojiTile } from "@repo/ui/components/emoji-tile";
import { useHideBottomButtons } from "@repo/ui/telegram";
import { prefersCalm } from "@repo/wrapped/Banana";
import { ZapStage } from "@repo/wrapped/Zap";
import { cn } from "@/utils/cn";
import { RowDate } from "../Chat/ExpenseRowParts";
import { findRow, landInRow, tintRow } from "./landInRow";
import { type Landing, MOMENTS } from "./useMoment";
import { useTelegramColor } from "./useTelegramColor";

/** The color fills the screen from the button that was tapped. */
const COVERS = 320;
/** Shorter than the other moments, because it comes more often. */
const STAYS = 1700;
/** The list may still be loading. After this it just fades. */
const GIVES_UP = 4500;
const FADES = 200;
/** Frames in which the row has to stay in place, as the list settles. */
const STEADY = 5;

const ExpenseLanding = ({
  landing,
  missed,
  onDone,
}: {
  landing: Landing;
  /** Its row is not going to be there. */
  missed: boolean;
  onDone: () => void;
}) => {
  const isFullscreen = useSignal(viewport.isFullscreen);
  const [leaving, setLeaving] = useState(false);
  const scene = MOMENTS[landing.name];
  useTelegramColor(leaving ? undefined : scene.page);
  useHideBottomButtons(true);

  const panel = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const ticket = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const hurried = useRef(false);
  const latest = useRef({ landing, missed, onDone });
  useEffect(() => {
    latest.current = { landing, missed, onDone };
  });

  useEffect(() => {
    const calm = prefersCalm();
    const start = performance.now();
    const { id, onCovered } = latest.current.landing;
    let covered = false;
    let steady = 0;
    let top = NaN;
    let frame = 0;
    let end: ReturnType<typeof setTimeout>;

    if (!calm)
      panel.current?.animate(
        [
          { clipPath: "circle(0% at 50% 100%)" },
          { clipPath: "circle(125% at 50% 100%)" },
        ],
        { duration: COVERS, easing: "cubic-bezier(0.4, 0, 0.2, 1)" }
      );
    // The next page draws after this, so that it does not hold up the color.
    const cover = setTimeout(
      () => {
        covered = true;
        onCovered();
      },
      calm ? 0 : COVERS
    );

    const leave = (row: HTMLElement | null) => {
      setLeaving(true);
      const flight =
        row && !calm && panel.current && stage.current && ticket.current
          ? landInRow({
              row,
              panel: panel.current,
              stage: stage.current,
              ticket: ticket.current,
              layer: layer.current!,
              color: scene.page,
            })
          : 0;
      if (!flight)
        panel.current?.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: FADES,
          fill: "both",
        });
      end = setTimeout(() => {
        if (row) {
          tintRow(row, scene.page);
          hapticFeedback.impactOccurred.ifAvailable("light");
        }
        latest.current.onDone();
      }, flight || FADES);
    };

    const watch = (now: number) => {
      const row = covered ? findRow(id) : null;
      const next = row?.getBoundingClientRect().top ?? NaN;
      steady = next === top ? steady + 1 : 0;
      top = next;
      const waited = now - start;
      if (row && steady >= STEADY && (hurried.current || waited > STAYS))
        return leave(row);
      const pointless =
        waited > GIVES_UP ||
        (latest.current.missed && (hurried.current || waited > STAYS));
      if (covered && pointless) return leave(null);
      frame = requestAnimationFrame(watch);
    };
    frame = requestAnimationFrame(watch);

    return () => {
      clearTimeout(cover);
      clearTimeout(end);
      cancelAnimationFrame(frame);
    };
  }, [scene.page]);

  return createPortal(
    <div className="z-90 fixed inset-0">
      <p role="status" className="sr-only">
        {[scene.title, landing.title, landing.amount].join(" ")}
      </p>
      <div
        ref={panel}
        className="wr absolute inset-0"
        style={{ backgroundColor: scene.page }}
      >
        <div
          ref={stage}
          className={cn(
            "flex min-h-0 flex-1 flex-col pb-[env(safe-area-inset-bottom)]",
            isFullscreen && "pt-24"
          )}
        >
          <ZapStage scene={scene}>
            <div
              ref={ticket}
              className="wr-up bg-card text-foreground relative left-1/2 mt-5 w-[calc(100vw-32px)] rounded-[20px] shadow-lg shadow-black/15"
              style={{
                translate: "-50% 0",
                rotate: "-2deg",
                fontFamily: "system-ui, sans-serif",
              }}
            >
              {/* The same parts as the row, so that it seems to be one thing. */}
              <Cell className="py-3">
                <RowDate date={landing.date} under="weekday" />
                <CellMedia variant="avatar">
                  <EmojiTile>{landing.emoji}</EmojiTile>
                </CellMedia>
                <CellContent className="gap-0.5">
                  <CellTitle className="truncate font-medium">
                    {landing.title}
                  </CellTitle>
                  <CellCaption className="truncate">
                    {landing.description}
                  </CellCaption>
                </CellContent>
                <CellAside>{landing.amount}</CellAside>
              </Cell>
            </div>
          </ZapStage>
        </div>
        <button
          type="button"
          aria-label="Close"
          className="absolute inset-0 outline-none"
          onClick={() => {
            hurried.current = true;
          }}
        />
      </div>
      <div
        ref={layer}
        aria-hidden
        className="pointer-events-none absolute inset-0"
      />
    </div>,
    document.body
  );
};

export default ExpenseLanding;
