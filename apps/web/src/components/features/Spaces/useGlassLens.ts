import { useEffect, useRef } from "react";

/** How many pixels from its edge a piece of glass bends what is behind it. */
const RIM = 14;
/** And by how many pixels at most. */
const BEND = 34;
const SVG = "http://www.w3.org/2000/svg";

/**
 * Only Chromium can bend what is behind an element. Safari says that it can,
 * and then draws no blur either, so asking CSS.supports() is not enough.
 */
const canBend = () => "userAgentData" in navigator;

/** Red says how far to look sideways, green how far up or down. Grey is flat. */
const lensMap = (width: number, height: number) => {
  const r = height / 2;
  const svg = `<svg xmlns="${SVG}" width="${width}" height="${height}"><defs><linearGradient id="x"><stop stop-color="#f00"/><stop offset="1" stop-color="#000"/></linearGradient><linearGradient id="y" x2="0" y2="1"><stop stop-color="#0f0"/><stop offset="1" stop-color="#000"/></linearGradient><filter id="b" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${RIM / 2.4}"/></filter></defs><rect width="100%" height="100%" fill="#000"/><rect width="100%" height="100%" fill="url(#x)"/><rect width="100%" height="100%" fill="url(#y)" style="mix-blend-mode:screen"/><rect x="${RIM / 2}" y="${RIM / 2}" width="${width - RIM}" height="${height - RIM}" rx="${r - RIM / 2}" fill="#808000" filter="url(#b)"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
};

const make = (name: string, attributes: Record<string, string | number>) => {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes))
    node.setAttribute(key, String(value));
  return node;
};

let count = 0;

/**
 * Bends what is behind each `liquid-glass` inside of this element at its edge,
 * like a lens. Elsewhere the glass has its blur and bright edge only.
 */
const useGlassLens = <Element extends HTMLElement = HTMLDivElement>() => {
  const ref = useRef<Element>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root || !canBend()) return;
    const svg = make("svg", { width: 0, height: 0, "aria-hidden": "true" });
    svg.setAttribute("style", "position:absolute");
    document.body.append(svg);

    const lenses = new Map<HTMLElement, SVGElement>();
    let timer = 0;
    const fit = (glass: HTMLElement, isSettled: boolean) => {
      const image = lenses.get(glass);
      const { offsetWidth: width, offsetHeight: height } = glass;
      if (!image || !width || !height) return;
      // While its size changes the lens is stretched, and then drawn again.
      image.setAttribute("width", String(width));
      image.setAttribute("height", String(height));
      if (isSettled) image.setAttribute("href", lensMap(width, height));
    };
    const sizes = new ResizeObserver((entries) => {
      for (const { target } of entries) fit(target as HTMLElement, false);
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        for (const glass of lenses.keys()) fit(glass, true);
      }, 60);
    });
    const find = () => {
      for (const [glass, image] of lenses)
        if (!root.contains(glass)) {
          sizes.unobserve(glass);
          image.parentElement?.remove();
          lenses.delete(glass);
        }
      for (const glass of root.querySelectorAll<HTMLElement>(
        '[class*="liquid-glass"]'
      )) {
        if (lenses.has(glass)) continue;
        const id = `glass-lens-${count++}`;
        const filter = make("filter", {
          id,
          filterUnits: "userSpaceOnUse",
          primitiveUnits: "userSpaceOnUse",
          x: 0,
          y: 0,
          width: 2000,
          height: 400,
          "color-interpolation-filters": "sRGB",
        });
        const image = make("feImage", {
          x: 0,
          y: 0,
          preserveAspectRatio: "none",
          result: "lens",
        });
        filter.append(
          image,
          make("feDisplacementMap", {
            in: "SourceGraphic",
            in2: "lens",
            scale: BEND,
            xChannelSelector: "R",
            yChannelSelector: "G",
          })
        );
        svg.append(filter);
        lenses.set(glass, image);
        fit(glass, true);
        glass.style.setProperty("--bend", `url(#${id})`);
        sizes.observe(glass);
      }
    };
    find();
    const changes = new MutationObserver(find);
    changes.observe(root, { childList: true, subtree: true });
    return () => {
      clearTimeout(timer);
      changes.disconnect();
      sizes.disconnect();
      for (const glass of lenses.keys()) glass.style.removeProperty("--bend");
      svg.remove();
    };
  }, []);

  return ref;
};

export default useGlassLens;
