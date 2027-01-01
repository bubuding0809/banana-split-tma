import { fileURLToPath } from "node:url";
import { type Plugin, build } from "vite";

/**
 * Puts src/firstPaint/inline.ts into index.html, so it runs at once. The main
 * code is often in the cache and would then start before the browser has drawn
 * anything, so it waits for that.
 */
export const paintFirst = (): Plugin => ({
  name: "paint-first",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    async handler(html, { chunk: entry }) {
      if (!entry) return;
      const at = (path: string) =>
        fileURLToPath(new URL(`./src/${path}`, import.meta.url));
      const built = await build({
        configFile: false,
        logLevel: "error",
        publicDir: false,
        build: {
          write: false,
          lib: {
            entry: at("firstPaint/inline.ts"),
            formats: ["iife"],
            name: "paintFirst",
          },
        },
      });
      const [result] = Array.isArray(built) ? built : [built];
      const code = "output" in result && result.output[0].code;
      if (!code) throw new Error("No code for the first paint");
      const src = `/${entry.fileName}`;
      const tag = new RegExp(
        `<script type="module"[^>]*src="${src}"></script>`
      );
      // Otherwise a change in Vite would only be noticed as a white page.
      if (!tag.test(html)) throw new Error("No main code in index.html");
      // No frames are drawn while the page is hidden, hence the timer.
      const start = `(()=>{let s;const go=()=>{if(!s){s=1;import(${JSON.stringify(src)})}};let shown;try{shown=paintFirst.paintFirst()}catch{}if(shown){requestAnimationFrame(()=>setTimeout(go));setTimeout(go,100)}else go()})()`;
      return {
        html: html.replace(
          tag,
          `<link rel="modulepreload" crossorigin href="${src}">`
        ),
        tags: [
          {
            tag: "script",
            injectTo: "body" as const,
            children: code.replaceAll("</", "<\\/"),
          },
          // Apart, so the app also starts when the script above fails.
          { tag: "script", injectTo: "body" as const, children: start },
        ],
      };
    },
  },
});
