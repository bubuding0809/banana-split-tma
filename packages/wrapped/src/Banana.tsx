import { type CSSProperties, useEffect, useRef } from "react";

const URL_BASE =
  "https://orodqkvkgttuahfmlajx.supabase.co/storage/v1/object/public/assets/lottie";

export type BananaName =
  | "blowing-bubblegum"
  | "blushing"
  | "cash"
  | "chocolate-dipped"
  | "confetti"
  | "dancing"
  | "evil-eggplant"
  | "flexing"
  | "hugging"
  | "laughing"
  | "loudspeaker"
  | "loving-it"
  | "peeling-mask-off"
  | "questioning"
  | "sarcasm-sign"
  | "sparkly-eyes"
  | "strawberry-kiss"
  | "this-is-fine"
  | "wise-elder";

/** Frames to play, where the rest does not suit the story. */
const FRAMES: Partial<Record<BananaName, [from: number, to: number]>> = {
  // Before it pulls out a sign of its own.
  "sarcasm-sign": [0, 64],
};

/**
 * Stickers that do something once and then only sway in how it ended. All are
 * parts of the whole: where to start, where the sway begins, and what to show
 * to people who do not want movement.
 */
const ONCE: Partial<
  Record<BananaName, { start: number; sway: number; still: number }>
> = {
  // The smile comes off.
  "peeling-mask-off": { start: 0.27, sway: 0.68, still: 0.75 },
};

const files = new Map<BananaName, Promise<string>>();
const loadFile = (name: BananaName) => {
  let file = files.get(name);
  if (!file) {
    file = fetch(`${URL_BASE}/banana-${name}.json`).then((response) => {
      if (!response.ok) throw new Error(`No banana: ${response.status}`);
      return response.text();
    });
    // The next screen that wants it may try again.
    file.catch(() => files.delete(name));
    files.set(name, file);
  }
  return file;
};
const loadPlayer = () => import("lottie-web/build/player/lottie_light");

/** So that it is there when its screen comes. */
export const preloadBanana = (name: BananaName) => {
  loadFile(name).catch(() => {});
  loadPlayer().catch(() => {});
};

export const prefersCalm = () =>
  matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * An animated sticker of Banana. Only decoration: without a connection the
 * screen is just without it.
 */
const Banana = ({
  name,
  className,
  style,
  onReady,
}: {
  name: BananaName;
  className?: string;
  style?: CSSProperties;
  /** It is there, so a still picture in its place can go. */
  onReady?: () => void;
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const ready = useRef(onReady);

  useEffect(() => {
    let stop = () => {};
    let gone = false;
    Promise.all([loadFile(name), loadPlayer()])
      .then(([file, { default: lottie }]) => {
        if (gone || !ref.current) return;
        // Parsed each time, because the player writes in it.
        const animationData = JSON.parse(file) as { ip: number; op: number };
        const frames = FRAMES[name];
        if (frames) [animationData.ip, animationData.op] = frames;
        const calm = prefersCalm();
        const once = ONCE[name];
        const player = lottie.loadAnimation({
          container: ref.current,
          animationData,
          autoplay: !calm && !once,
          loop: !once,
          rendererSettings: { viewBoxOnly: true },
        });
        const frame = (part: number) => (player.totalFrames - 1) * part;
        if (calm) player.goToAndStop(frame(once?.still ?? 0.6), true);
        else if (once) {
          let back = false;
          player.addEventListener("complete", () => {
            back = !back;
            const sway: [number, number] = [frame(once.sway), frame(1)];
            player.playSegments(back ? [sway[1], sway[0]] : sway, true);
          });
          player.goToAndPlay(frame(once.start), true);
        }
        stop = () => player.destroy();
        ready.current?.();
      })
      .catch(() => {});
    return () => {
      gone = true;
      stop();
    };
  }, [name]);

  return (
    <div
      ref={ref}
      aria-hidden
      className={`wr-banana ${className ?? "wr-up"}`}
      style={style}
    />
  );
};

export default Banana;
