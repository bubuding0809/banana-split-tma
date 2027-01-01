/** How a group's amount shows on its picture. Change the look here. */
const RING = { thinnest: 2, thickest: 5.5 };

/** Thicker for a bigger amount, next to the biggest one. */
export const ringWidth = (net: number, biggest: number) =>
  biggest > 0
    ? RING.thinnest +
      (RING.thickest - RING.thinnest) * Math.min(1, Math.abs(net) / biggest)
    : RING.thinnest;

/** Short enough for a badge: +118, −1.2k, +23k. Nothing for less than 1 cent. */
export const shortAmount = (net: number) => {
  const size = Math.abs(net);
  if (size < 0.01) return null;
  const inThousands = size / 1000;
  const text =
    size < 1
      ? "<1"
      : size < 999.5
        ? String(Math.round(size))
        : inThousands < 9.95
          ? `${Number(inThousands.toFixed(1))}k`
          : inThousands < 999.5
            ? `${Math.round(inThousands)}k`
            : `${Number((inThousands / 1000).toFixed(1))}M`;
  return `${net < 0 ? "−" : "+"}${text}`;
};
