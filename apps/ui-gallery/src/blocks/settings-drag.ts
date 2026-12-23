import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

export interface Point {
  x: number;
  y: number;
}
interface Options {
  onStart: () => void;
  /** Also called while the page scrolls under a still pointer. */
  onMove: (id: string, point: Point) => void;
  onCancel: () => void;
}

const MOUSE_SLOP = 8;
const TOUCH_DELAY = 180;
const EDGE = 110;
const EDGE_SPEED = 6;

/**
 * Stand-in for @dnd-kit, which the real page uses. A mouse drags after a few
 * pixels, a finger after a short hold, so a swipe still scrolls the page.
 */
export const usePointerDrag = <From extends string>(options: Options) => {
  const [dragging, setDragging] = useState<{
    id: string;
    /** Where the drag began. */
    from: From;
    width: number;
  } | null>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const point = useRef<Point>({ x: 0, y: 0 });
  const stop = useRef<(() => void) | null>(null);
  const moved = useRef(false);
  const handlers = useRef(options);

  useEffect(() => {
    handlers.current = options;
  });
  useEffect(() => () => stop.current?.(), []);

  const placeGhost = () => {
    const { x, y } = point.current;
    if (ghostRef.current) ghostRef.current.style.translate = `${x}px ${y}px`;
  };
  useLayoutEffect(placeGhost, [dragging]);

  const start = (
    event: ReactPointerEvent<HTMLElement>,
    id: string,
    from: From
  ) => {
    if (event.button !== 0 || stop.current) return;
    const el = event.currentTarget;
    const { pointerId, clientX, clientY } = event;
    const touch = event.pointerType !== "mouse";
    let active = false;
    let timer = 0;
    let frame = 0;
    point.current = { x: clientX, y: clientY };
    moved.current = false;

    const scrollAtEdges = () => {
      const { y } = point.current;
      const by =
        y < EDGE ? -EDGE_SPEED : y > innerHeight - EDGE ? EDGE_SPEED : 0;
      if (by) {
        const before = scrollY;
        scrollBy(0, by);
        if (scrollY !== before) handlers.current.onMove(id, point.current);
      }
      frame = requestAnimationFrame(scrollAtEdges);
    };
    const begin = () => {
      active = true;
      moved.current = true;
      handlers.current.onStart();
      setDragging({ id, from, width: el.offsetWidth });
      scrollAtEdges();
    };
    const onMove = (move: PointerEvent) => {
      if (move.pointerId !== pointerId) return;
      const next = { x: move.clientX, y: move.clientY };
      if (!active) {
        if (Math.hypot(next.x - clientX, next.y - clientY) <= MOUSE_SLOP)
          return;
        if (touch) return end();
        point.current = next;
        begin();
        return;
      }
      point.current = next;
      placeGhost();
      handlers.current.onMove(id, next);
    };
    const end = () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", onMove);
      removeEventListener("pointerup", onUp);
      removeEventListener("pointercancel", onPointerCancel);
      removeEventListener("keydown", onKeyDown);
      el.removeEventListener("touchmove", onTouchMove);
      active = false;
      stop.current = null;
      setDragging(null);
      // The click that follows a drag must not count as a tap.
      setTimeout(() => {
        moved.current = false;
      });
    };
    const onUp = (up: PointerEvent) => {
      if (up.pointerId === pointerId) end();
    };
    const cancel = () => {
      if (active) handlers.current.onCancel();
      end();
    };
    const onPointerCancel = (event: PointerEvent) => {
      if (event.pointerId === pointerId) cancel();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    const onTouchMove = (event: TouchEvent) => {
      if (active) event.preventDefault();
    };

    addEventListener("pointermove", onMove);
    addEventListener("pointerup", onUp);
    addEventListener("pointercancel", onPointerCancel);
    addEventListener("keydown", onKeyDown);
    // On the element: touch events keep going to it after it leaves the page,
    // which happens when a tile changes zones, and would not reach the window.
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    if (touch) timer = window.setTimeout(begin, TOUCH_DELAY);
    stop.current = end;
  };

  const wasDragged = useCallback(() => moved.current, []);
  return { dragging, ghostRef, start, wasDragged };
};
