import "@fontsource-variable/figtree/index.css";
import "@fontsource/bagel-fat-one/latin-400.css";
import "@fontsource/gaegu/latin-700.css";
import "./wrapped.css";
import { useEffect, useMemo, useState } from "react";
import { preloadBanana } from "./Banana";
import { SCENES, type SceneProps } from "./scenes";
import { type SceneId, storyOf } from "./wrappedCopy";

interface WrappedDeckProps extends Omit<SceneProps, "peeled"> {
  /** Features this person has not used yet. */
  ideas: Parameters<typeof storyOf>[1];
  className?: string;
  /** Gets the color of the screen that is showing. */
  onColor?: (color: `#${string}`) => void;
  onStep?: () => void;
  /** Gets each screen when it shows. */
  onScene?: (id: SceneId) => void;
}

/**
 * The story. The admin page shows this same one, so it has no Telegram in it,
 * and sizes follow the deck, not the window.
 */
const WrappedDeck = ({
  ideas,
  className,
  onColor,
  onStep,
  onScene,
  ...props
}: WrappedDeckProps) => {
  const { data } = props;
  const story = useMemo(() => storyOf(data, ideas), [data, ideas]);
  // By name, because ideas can arrive when somebody is already reading.
  const [current, setCurrent] = useState(story[0]!);
  const [peeled, setPeeled] = useState(false);

  const index = Math.max(0, story.indexOf(current));
  const id = story[index]!;
  const next = story[index + 1];
  const scene = SCENES[id]({ ...props, peeled });

  const go = (to: number) => {
    const target = story[to];
    if (!target) return;
    onStep?.();
    setCurrent(target);
  };
  const forward = () => {
    if (id !== "answer" || peeled) return go(index + 1);
    onStep?.();
    setPeeled(true);
  };

  useEffect(() => onScene?.(id), [onScene, id]);
  useEffect(() => onColor?.(scene.page), [onColor, scene.page]);

  // From the texts only, so it does not matter that the rest is not there yet.
  const nextBanana = next && SCENES[next]({ ...props, peeled }).banana;
  useEffect(() => {
    if (nextBanana) preloadBanana(nextBanana);
  }, [nextBanana]);

  return (
    <div
      className={`wr ${className ?? ""}`}
      style={{ backgroundColor: scene.page }}
      onClick={({ target, clientX }) => {
        // A picture to hold lies on top of the buttons, but a tap still counts.
        if (!(target instanceof HTMLImageElement)) return;
        const { left, width } = target.getBoundingClientRect();
        if (clientX < left + width / 3) go(index - 1);
        else forward();
      }}
      onKeyDown={({ key, target, currentTarget }) => {
        // Keys pressed in a drawer that a button opened also end up here.
        if (!currentTarget.contains(target as Node)) return;
        if (key === "ArrowRight") forward();
        if (key === "ArrowLeft") go(index - 1);
      }}
    >
      <button
        type="button"
        data-back
        aria-label="Previous"
        disabled={index === 0}
        onClick={() => go(index - 1)}
        className="wr-tap"
      />
      <button
        type="button"
        aria-label={id === "answer" && !peeled ? "Peel the banana" : "Next"}
        disabled={!next}
        onClick={forward}
        className="wr-tap"
      />
      <p aria-live="polite" className="sr-only">
        {scene.says}
      </p>
      <div className="wr-frame">
        <div aria-hidden className="wr-bars">
          {story.map((step, i) => (
            <span key={step} data-ahead={i > index || undefined} />
          ))}
        </div>
        <div key={`${id}-art`} aria-hidden className="wr-stage">
          {scene.art}
        </div>
        <div key={`${id}-controls`} className="wr-stage">
          {scene.controls}
        </div>
      </div>
    </div>
  );
};

export default WrappedDeck;
