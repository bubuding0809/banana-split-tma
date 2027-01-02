import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { getDeck, ME, onDeck, wasSwipedIn } from "./deck";
import SpacePicture from "./SpacePicture";
import type { Space } from "./useSpaces";

export interface Picture {
  name: string;
  photoUrl?: string;
}
let lastPicture: Picture | null = null;

export const pictureOf = ({ name, fullName, photoUrl }: Space): Picture => ({
  name: fullName ?? name,
  photoUrl,
});

/** This page's own, the one in the middle, and the ones beside that. */
export const spacesAround = (spaces: Space[], index: number, middle: number) =>
  [...new Set([0, middle - 1, middle, middle + 1])]
    .filter((slot) => spaces[index + slot])
    .map((slot) => ({ slot, one: spaces[index + slot] }));

interface SpaceLightsProps {
  space: number;
  /** By how far their cards are from this page's own, which is at 0. */
  around: { slot: number; one: Space }[];
  /** How big the pictures are drawn. */
  className: string;
}

/**
 * The blurred pictures of some spaces, as light. A swipe mixes them, and after
 * a tap the last one goes over into the new one. So it never goes dark.
 */
const SpaceLights = ({ space, around, className }: SpaceLightsProps) => {
  const ref = useRef<HTMLDivElement>(null);
  // Swiping has mixed the two already. Otherwise the last one fades out.
  const beforeOf = () => (wasSwipedIn(space) ? null : lastPicture);
  const [came, setCame] = useState(() => ({ space, before: beforeOf() }));
  if (came.space !== space) setCame({ space, before: beforeOf() });
  const { before } = came;
  const here = around.find(({ slot }) => !slot)?.one;
  useEffect(() => {
    if (here) lastPicture = pictureOf(here);
  });

  useLayoutEffect(() => {
    const mix = () => {
      const { offset } = getDeck(space);
      for (const light of ref.current?.querySelectorAll<HTMLElement>(
        "[data-light]"
      ) ?? [])
        light.style.opacity = String(
          Math.max(0, 1 - Math.abs(Number(light.dataset.light) - offset))
        );
    };
    mix();
    return onDeck(mix);
  });

  const light = (picture: Picture, fade?: string) => (
    <span
      className={cn(
        "absolute inset-0 grid place-items-center transition-opacity duration-500",
        fade
      )}
    >
      <span className={cn("block blur-sm saturate-150", className)}>
        <SpacePicture {...picture} size={64} />
      </span>
    </span>
  );

  return (
    <div ref={ref} className="absolute inset-0">
      {before && (
        <div key={`before-${space}`}>
          {light(before, "starting:opacity-100 opacity-0")}
        </div>
      )}
      {around.map(({ slot, one }) => (
        <div
          // A new one when it fades in, also if it was beside the last one.
          key={`${one.chatId ?? ME}${!slot && before ? "-in" : ""}`}
          data-light={slot}
          className="absolute inset-0 will-change-[opacity]"
        >
          {light(
            pictureOf(one),
            !slot && before ? "starting:opacity-0" : undefined
          )}
        </div>
      ))}
    </div>
  );
};

export default SpaceLights;
