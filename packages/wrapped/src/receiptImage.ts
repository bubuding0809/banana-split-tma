import { receiptRank, receiptRows } from "./wrappedCopy";
import type { Wrapped } from "./types";

const WIDTH = 1080;
const HEIGHT = 1440;
const PAPER = { x: 110, width: 860 };
const PADDING = 70;
const ROW = 72;
const RANK = 120;
const TOOTH = 43;

const YELLOW = "#ffe135";
const INK = "#1c1606";
const WHITE = "#fffdf3";
const FADED = "#8a8371";
const MONO = 'ui-monospace, "SF Mono", Menlo, "Roboto Mono", monospace';

/** Shortens `text` to `max` pixels. Spreads it, so emoji stay whole. */
const fit = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
  if (ctx.measureText(text).width <= max) return text;
  const letters = [...text];
  while (letters.length && ctx.measureText(`${letters.join("")}…`).width > max)
    letters.pop();
  return `${letters.join("").trimEnd()}…`;
};

const drawPaper = (
  ctx: CanvasRenderingContext2D,
  y: number,
  height: number
) => {
  const { x, width } = PAPER;
  const teeth = width / TOOTH;
  ctx.beginPath();
  ctx.moveTo(x, y);
  for (let i = 0; i < teeth; i++) {
    ctx.lineTo(x + (i + 0.5) * TOOTH, y + 20);
    ctx.lineTo(x + (i + 1) * TOOTH, y);
  }
  for (let i = teeth; i > 0; i--) {
    ctx.lineTo(x + i * TOOTH, y + height);
    ctx.lineTo(x + (i - 0.5) * TOOTH, y + height - 20);
  }
  ctx.lineTo(x, y + height);
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.fill();
};

const drawRule = (ctx: CanvasRenderingContext2D, y: number) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 10]);
  ctx.beginPath();
  ctx.moveTo(PAPER.x + PADDING, y);
  ctx.lineTo(PAPER.x + PAPER.width - PADDING, y);
  ctx.stroke();
  ctx.setLineDash([]);
};

/** The card to share, as a picture. What people see is what they send. */
export const drawReceipt = (
  data: Wrapped,
  { showAmounts, link }: { showAmounts: boolean; link: string }
): Promise<Blob> => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("No canvas"));

  const rows = receiptRows(data, showAmounts);
  const left = PAPER.x + PADDING;
  const right = PAPER.x + PAPER.width - PADDING;
  const rank = receiptRank(data);
  const height = 420 + rows.length * ROW + (rank ? RANK : 0);
  const top = (HEIGHT - height) / 2;

  ctx.fillStyle = YELLOW;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  drawPaper(ctx, top, height);

  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "center";
  ctx.fillStyle = INK;
  ctx.font = `700 60px ${MONO}`;
  ctx.fillText("🍌 BANANA SPLITZ", WIDTH / 2, top + 125);
  ctx.font = `400 36px ${MONO}`;
  ctx.fillStyle = FADED;
  ctx.fillText(`Year receipt · ${data.year}`, WIDTH / 2, top + 185);
  drawRule(ctx, top + 230);

  rows.forEach(([label, value], index) => {
    const y = top + 300 + index * ROW;
    ctx.textAlign = "left";
    ctx.font = `400 36px ${MONO}`;
    ctx.fillStyle = FADED;
    ctx.fillText(label, left, y);
    const labelWidth = ctx.measureText(label).width;
    ctx.textAlign = "right";
    ctx.font = `700 36px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.fillText(fit(ctx, value, right - left - labelWidth - 40), right, y);
  });

  let end = top + 300 + rows.length * ROW;
  if (rank) {
    drawRule(ctx, end - 28);
    ctx.font = `800 52px ${MONO}`;
    ctx.fillStyle = INK;
    ctx.textAlign = "left";
    ctx.fillText("LOGGER", left, end + 50);
    ctx.textAlign = "right";
    ctx.fillText(rank, right, end + 50);
    end += RANK;
  }
  drawRule(ctx, end - 28);
  ctx.textAlign = "center";
  ctx.font = `400 32px ${MONO}`;
  ctx.fillStyle = FADED;
  ctx.fillText(link, WIDTH / 2, end + 38);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Empty picture"))),
      "image/png"
    )
  );
};
