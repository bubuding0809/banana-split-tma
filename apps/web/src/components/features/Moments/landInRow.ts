const FLIGHT = 560;
const TINT = 900;
/** Fast away, soft down, like a drawer on iOS. */
const EASE = "cubic-bezier(0.32, 0.72, 0, 1)";

export const findRow = (id: string) =>
  document.querySelector<HTMLElement>(
    `[data-transaction-id="${CSS.escape(id)}"]`
  );

const tint = (color: string) => `inset 0 0 0 100vmax ${color}`;

/** A row that just landed keeps the color of the moment for a second. */
export const tintRow = (row: HTMLElement, color: string) =>
  row.animate(
    [{ boxShadow: tint(`${color}59`) }, { boxShadow: tint(`${color}00`) }],
    { duration: TINT, easing: "ease-out" }
  );

interface Flight {
  row: HTMLElement;
  /** The screen in the color of the moment. It closes around the row. */
  panel: HTMLElement;
  /** What is on it, except for the ticket. */
  stage: HTMLElement;
  ticket: HTMLElement;
  /** Empty, and not cut off by the panel. */
  layer: HTMLElement;
  color: string;
}

/**
 * Turns the moment into the row: the screen closes around it, the ticket
 * becomes its content, and the rows below make room. Returns how long it
 * takes. Works on the elements, so the list itself knows nothing about it.
 */
export const landInRow = ({
  row,
  panel,
  stage,
  ticket,
  layer,
  color,
}: Flight): number => {
  const to = row.getBoundingClientRect();
  const from = ticket.getBoundingClientRect();
  const { borderRadius } = getComputedStyle(row);
  const timing = { duration: FLIGHT, easing: EASE, fill: "both" } as const;

  const copy = row.cloneNode(true) as HTMLElement;
  copy.removeAttribute("data-transaction-id");
  Object.assign(copy.style, { margin: "0", height: "100%", borderRadius: "0" });
  const card = document.createElement("div");
  Object.assign(card.style, {
    position: "absolute",
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    overflow: "hidden",
  });
  const cover = ticket.cloneNode(true) as HTMLElement;
  Object.assign(cover.style, {
    position: "absolute",
    inset: "0",
    width: "auto",
    height: "auto",
    margin: "0",
    maxWidth: "none",
    translate: "none",
    rotate: "none",
    borderRadius: "0",
    animation: "none",
  });
  card.append(copy, cover);
  layer.append(card);
  ticket.style.visibility = "hidden";

  const x = from.left + from.width / 2 - (to.left + to.width / 2);
  const y = from.top + from.height / 2 - (to.top + to.height / 2);
  card.animate(
    [
      {
        transform: `translate(${x}px, ${y}px) rotate(-2deg)`,
        borderRadius: "20px",
      },
      { transform: "none", borderRadius },
    ],
    timing
  );
  cover.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: FLIGHT * 0.45,
    delay: FLIGHT * 0.15,
    easing: "ease-out",
    fill: "both",
  });
  copy.animate(
    [{ boxShadow: tint(`${color}00`) }, { boxShadow: tint(`${color}59`) }],
    timing
  );

  stage.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(0.9)" }], {
    duration: 180,
    easing: "ease-out",
    fill: "both",
  });
  const { clientWidth: width, clientHeight: height } = panel;
  panel.animate(
    [
      { clipPath: "inset(0px 0px 0px 0px round 0px)" },
      {
        clipPath: `inset(${to.top}px ${width - to.right}px ${height - to.bottom}px ${to.left}px round ${borderRadius})`,
      },
    ],
    timing
  );

  // The copy is there in its place.
  row.animate([{ opacity: 0 }, { opacity: 0 }], FLIGHT);
  const item = row.parentElement;
  const index = Number(item?.dataset.index);
  for (const other of item?.parentElement?.children ?? [])
    if (other instanceof HTMLElement && Number(other.dataset.index) > index)
      // Not `transform`, which is where the list puts it.
      other.animate(
        [{ translate: `0 ${-to.height}px` }, { translate: "0 0" }],
        { duration: FLIGHT, easing: EASE }
      );
  return FLIGHT;
};
