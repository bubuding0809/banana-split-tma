import { useEffect, useRef, useState } from "react";
import { cn } from "@repo/ui/lib/utils";
import { getPointerTarget, onPointerTarget } from "./cardPointer";
import SpacePicture from "./SpacePicture";

interface Picture {
  name: string;
  photoUrl?: string;
}

/** One light: where it rests from the picture, and the part that it shows. */
interface Light {
  restX: number;
  restY: number;
  radius: number;
  /** Shifts the picture inside it, so that each has another colour. */
  part: string;
}
const LIGHTS: Light[] = [
  { restX: -120, restY: 30, radius: 120, part: "50% 50%" },
  { restX: 110, restY: 70, radius: 115, part: "-50% -50%" },
  { restX: 0, restY: -50, radius: 105, part: "0% 60%" },
  { restX: 190, restY: -40, radius: 85, part: "-60% 30%" },
  { restX: -60, restY: 130, radius: 90, part: "40% -60%" },
];

/** How strongly they are pulled back, and how soon they come to rest. */
const FEEL = {
  calm: { pull: 42, drag: 7, push: 0 },
  crazy: { pull: 34, drag: 2.3, push: 900 },
};

const FIELD_HEIGHT = 440;
/** Around the middle of the selected picture. */
const MIDDLE_Y = 135;

// Goes on where it was on the last page, and with its speed.
const bodies = LIGHTS.map(() => ({ x: NaN, y: NaN, vx: 0, vy: 0 }));
let lastPicture: Picture | null = null;

interface LightFieldProps extends Picture {
  feel: keyof typeof FEEL;
  /** Nothing moves while you can't see it. */
  isSeen: boolean;
  /** Where the top of the screen is from here. */
  top: number;
}

/** Soft lights in the colours of the picture that the card points at. */
const LightField = ({ name, photoUrl, feel, isSeen, top }: LightFieldProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [pictures, setPictures] = useState<(Picture | null)[]>([
    lastPicture,
    { name, photoUrl },
  ]);
  const current = pictures[1];
  if (current?.name !== name || current.photoUrl !== photoUrl)
    setPictures([current ?? null, { name, photoUrl }]);
  useEffect(() => {
    lastPicture = { name, photoUrl };
  }, [name, photoUrl]);

  useEffect(() => {
    const field = ref.current;
    if (!field || !isSeen) return;
    const spots = [...field.children] as HTMLElement[];
    const card = document.querySelector<HTMLElement>("[data-group-card]");
    const isStill = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const { pull, drag, push } = FEEL[feel];
    let frame = 0;
    let time = 0;
    let lean = 0;
    let leanSpeed = 0;

    const rest = (index: number) => {
      const width = field.clientWidth;
      const x = Math.min(Math.max(getPointerTarget().x, 0), width);
      const { restX, restY } = LIGHTS[index]!;
      return { x: x + restX, y: MIDDLE_Y + restY };
    };
    const draw = () => {
      bodies.forEach(({ x, y }, index) => {
        const spot = spots[index];
        if (spot) spot.style.transform = `translate3d(${x}px,${y}px,0)`;
      });
      // In the crazy one the glass leans along with the lights.
      if (card)
        card.style.transform =
          Math.abs(lean) > 0.01 ? `rotate(${lean}deg)` : "";
    };
    const step = (seconds: number) => {
      const width = field.clientWidth;
      bodies.forEach((body, index) => {
        const to = rest(index);
        let ax = (to.x - body.x) * pull - body.vx * drag;
        let ay = (to.y - body.y) * pull - body.vy * drag;
        if (push)
          bodies.forEach((other, at) => {
            if (at === index) return;
            // Soft, so that they squeeze past each other and settle.
            const dx = body.x - other.x;
            const dy = body.y - other.y;
            const far = Math.hypot(dx, dy) || 1;
            const near =
              1 -
              far / (LIGHTS[index]!.radius * 0.5 + LIGHTS[at]!.radius * 0.5);
            if (near <= 0) return;
            ax += (dx / far) * near * push;
            ay += (dy / far) * near * push;
          });
        body.vx += ax * seconds;
        body.vy += ay * seconds;
        body.x += body.vx * seconds;
        body.y += body.vy * seconds;
        if (!push) return;
        // Bounces off the sides of the phone.
        if (body.x < 0 || body.x > width) {
          const isOut = body.x < 0 ? body.vx < 0 : body.vx > 0;
          if (isOut && Math.abs(body.vx) > 120) body.vx *= -0.7;
        }
      });
      if (push) {
        const flow =
          bodies.reduce((sum, { vx }) => sum + vx, 0) / bodies.length;
        const to = Math.max(-2.2, Math.min(2.2, flow / 320));
        leanSpeed += ((to - lean) * 120 - leanSpeed * 9) * seconds;
        lean += leanSpeed * seconds;
      }
    };
    const isMoving = () =>
      Math.abs(lean) > 0.02 ||
      Math.abs(leanSpeed) > 0.1 ||
      bodies.some(({ vx, vy }) => Math.hypot(vx, vy) > 2.5);
    let quiet = 0;
    let lastX = getPointerTarget().x;
    const run = (now: number) => {
      let left = Math.min((now - time) / 1000, 1 / 20);
      time = now;
      for (; left > 0; left -= 1 / 120) step(Math.min(left, 1 / 120));
      quiet = isMoving() ? 0 : quiet + 1;
      if (quiet > 10) {
        lean = 0;
        frame = 0;
      }
      draw();
      if (quiet <= 10) frame = requestAnimationFrame(run);
    };
    const wake = () => {
      if (isStill) {
        bodies.forEach((body, index) =>
          Object.assign(body, rest(index), { vx: 0, vy: 0 })
        );
        draw();
        return;
      }
      quiet = 0;
      const jump = getPointerTarget().x - lastX;
      lastX += jump;
      // Another group: they scatter up and down on their way over.
      if (push && Math.abs(jump) > 40)
        bodies.forEach((body, index) => {
          const kick = Math.min(Math.abs(jump) * 5, 800) * (0.6 + index * 0.1);
          body.vy += index % 2 ? kick : -kick;
        });
      if (frame) return;
      time = performance.now();
      frame = requestAnimationFrame(run);
    };

    bodies.forEach((body, index) => {
      if (Number.isNaN(body.x)) Object.assign(body, rest(index));
    });
    draw();
    wake();
    const stop = onPointerTarget(wake);

    // The lights jump away from your finger.
    const poke = (event: PointerEvent) => {
      if (!push || isStill) return;
      const box = field.getBoundingClientRect();
      const y = event.clientY - box.top;
      if (y > FIELD_HEIGHT) return;
      for (const body of bodies) {
        const dx = body.x - (event.clientX - box.left);
        const dy = body.y - y;
        const far = Math.hypot(dx, dy) || 1;
        const hit = Math.max(0, 1 - far / 320) * 900;
        body.vx += (dx / far) * hit;
        body.vy += (dy / far) * hit;
      }
      wake();
    };
    addEventListener("pointerdown", poke, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      if (card) card.style.transform = "";
      stop();
      removeEventListener("pointerdown", poke);
    };
  }, [feel, isSeen]);

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -z-10 overflow-hidden opacity-45 [mask-image:linear-gradient(to_bottom,black_75%,transparent)]"
      style={{ height: FIELD_HEIGHT, top }}
    >
      <div ref={ref} className="size-full">
        {LIGHTS.map(({ radius, part }, index) => (
          <span
            key={index}
            className="absolute left-0 top-0 will-change-transform"
          >
            <span
              className={cn("motion-safe:animate-light-drift absolute")}
              style={{
                animationPlayState: isSeen ? "running" : "paused",
                animationDelay: `${index * -3.7}s`,
                animationDuration: `${11 + index * 2}s`,
              }}
            >
              <span
                className="absolute -left-8 -top-8 block size-16 rounded-full blur-[10px] saturate-150"
                style={{ scale: radius / 32 }}
              >
                {pictures.map(
                  (one, at) =>
                    one && (
                      <span
                        key={`${at}${one.name}`}
                        className={cn(
                          "absolute inset-0 overflow-hidden rounded-full",
                          at === 1 &&
                            "starting:opacity-0 transition-opacity duration-700"
                        )}
                      >
                        <span
                          className="block"
                          style={{
                            transform: `scale(2.4) translate(${part
                              .split(" ")
                              .map((by) => `${parseFloat(by) * 0.45}%`)
                              .join()})`,
                          }}
                        >
                          <SpacePicture {...one} size={64} />
                        </span>
                      </span>
                    )
                )}
              </span>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
};

export default LightField;
