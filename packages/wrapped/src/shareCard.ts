import type { Card } from "./wrappedCopy";

const WIDTH = 1080;
const HEIGHT = 1620;
const PAPER = { x: 110, width: 860 };
const PADDING = 64;
const BANANA = 440;
/** How far the paper covers the banana, whose lower edge is a cut. */
const OVERLAP = 60;
const TOOTH = 43;

const TITLE = { line: 112, max: 112, lines: 2 };
const ROW = 88;
const INTRO = 76;
const QUOTE = 100;
const BARCODE = 72;
/** The paper around the texts, and what is always on it. */
const CHROME = 516;

const INK = "#1c1606";
const PEN = "#1240c4";
const WHITE = "#fffdf3";
const FAT = '"Bagel Fat One", sans-serif';
const HAND = "Gaegu, cursive";
const PLAIN = '"Figtree Variable", system-ui, sans-serif';

const STILLS = {
  confetti: new URL("./confetti.webp", import.meta.url).href,
  "chocolate-dipped": new URL("./chocolate-dipped.webp", import.meta.url).href,
};

const loadImage = async (src: string) => {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
};

/** Shortens `text` to `max` pixels. Spreads it, so emoji stay whole. */
const fit = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
  if (ctx.measureText(text).width <= max) return text;
  const letters = [...text];
  while (letters.length && ctx.measureText(`${letters.join("")}…`).width > max)
    letters.pop();
  return `${letters.join("").trimEnd()}…`;
};

const wrap = (ctx: CanvasRenderingContext2D, text: string, max: number) => {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const longer = `${lines.at(-1) ?? ""} ${word}`.trim();
    if (lines.length && ctx.measureText(longer).width <= max)
      lines[lines.length - 1] = longer;
    else lines.push(word);
  }
  return lines;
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
  ctx.lineTo(x + width, y);
  for (let i = teeth; i > 0; i--) {
    ctx.lineTo(x + i * TOOTH, y + height);
    ctx.lineTo(x + (i - 0.5) * TOOTH, y + height - 24);
  }
  ctx.lineTo(x, y + height);
  ctx.closePath();
  ctx.fillStyle = WHITE;
  ctx.fill();
};

const drawRule = (ctx: CanvasRenderingContext2D, y: number) => {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 12]);
  ctx.beginPath();
  ctx.moveTo(PAPER.x + PADDING, y);
  ctx.lineTo(PAPER.x + PAPER.width - PADDING, y);
  ctx.stroke();
  ctx.setLineDash([]);
};

const drawBarcode = (ctx: CanvasRenderingContext2D, y: number) => {
  const end = PAPER.x + PAPER.width - PADDING;
  const widths = [8, 14, 5, 5, 11, 20, 5, 8];
  for (let x = PAPER.x + PADDING, i = 0; x < end; i++) {
    const width = widths[i % widths.length]!;
    if (i % 2 === 0) ctx.fillRect(x, y, Math.min(width, end - x), BARCODE);
    x += width;
  }
};

/** The card to share, as a picture. What people see is what they send. */
export const drawCard = async (card: Card, link: string): Promise<Blob> => {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No canvas");

  // A canvas does not wait for fonts. Without them it takes the next best.
  const [banana] = await Promise.all([
    loadImage(STILLS[card.banana]),
    ...[`400 40px ${FAT}`, `700 40px ${HAND}`, `600 40px ${PLAIN}`].map(
      (font) => document.fonts.load(font).catch(() => [])
    ),
  ]);

  const left = PAPER.x + PADDING;
  const right = PAPER.x + PAPER.width - PADDING;
  let size = TITLE.max;
  let title: string[];
  do {
    ctx.font = `400 ${size}px ${FAT}`;
    title = wrap(ctx, card.title, right - left);
    size -= 6;
  } while (title.length > TITLE.lines && size > 40);

  const height =
    CHROME +
    title.length * TITLE.line +
    card.rows.length * ROW +
    (card.intro ? INTRO : 0) +
    (card.quote ? QUOTE : 0);
  const paper = (HEIGHT - height - BANANA + OVERLAP) / 2 + BANANA - OVERLAP;

  ctx.fillStyle = card.color;
  ctx.fillRect(0, 0, WIDTH, HEIGHT);
  ctx.drawImage(
    banana,
    (WIDTH - BANANA) / 2,
    paper + OVERLAP - BANANA,
    BANANA,
    BANANA
  );
  drawPaper(ctx, paper, height);

  ctx.fillStyle = INK;
  ctx.textAlign = "center";
  let y = paper + 64;
  if (card.intro) {
    const font = ctx.font;
    ctx.font = `700 56px ${HAND}`;
    y += INTRO;
    ctx.fillText(card.intro, WIDTH / 2, y - 14);
    ctx.font = font;
  }
  for (const line of title) {
    y += TITLE.line;
    ctx.fillText(line, WIDTH / 2, y - 14);
  }
  if (card.quote) {
    ctx.fillStyle = PEN;
    let quote = 56;
    do ctx.font = `700 ${quote--}px ${HAND}`;
    while (ctx.measureText(card.quote).width > right - left);
    y += QUOTE;
    ctx.fillText(card.quote, WIDTH / 2, y - 16);
    ctx.fillStyle = INK;
  }
  y += 64;
  drawRule(ctx, y);
  y += 28;
  for (const [label, value] of card.rows) {
    y += ROW;
    ctx.font = `700 66px ${HAND}`;
    ctx.textAlign = "right";
    ctx.fillText(value, right, y - 14);
    const room = right - left - ctx.measureText(value).width - 40;
    ctx.textAlign = "left";
    ctx.fillText(fit(ctx, label, room), left, y - 14);
  }
  y += 42;
  drawRule(ctx, y);
  y += 44;
  drawBarcode(ctx, y);
  y += BARCODE + 48;
  ctx.textAlign = "center";
  ctx.font = `600 32px ${PLAIN}`;
  ctx.fillText(card.footer, WIDTH / 2, y);
  ctx.fillText(link, WIDTH / 2, y + 46);

  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("Empty picture"))),
      "image/png"
    )
  );
};
