import { readdirSync, readFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { codeToHtml } from "shiki";
import type { Plugin } from "vite";

const EXAMPLES = join(import.meta.dirname, "src/docs/examples");
const COMPONENTS = join(
  import.meta.dirname,
  "../../packages/ui/src/components"
);
const EXAMPLES_ID = "virtual:docs-examples";
const SNIPPET = "\0docs-snippet:";

const highlight = async (source: string, lang: string) => {
  const code = source.replaceAll("@repo/ui", "@banananasplitz/ui").trim();
  const html = await codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  });
  return { code, html };
};

/** Names in `export { A, type B }`, without types and helpers. */
const partsOf = (source: string) =>
  [...source.matchAll(/^export \{([^}]*)\}/gm)]
    .flatMap(([, names]) => (names ?? "").split(","))
    .map((name) => name.trim())
    .filter((name) => name && !name.startsWith("type "));

/**
 * Highlights code while building, so the site ships no highlighter.
 * `virtual:docs-examples` has every example; `file.css?snippet` has one file.
 */
export const docsExamples = (): Plugin => ({
  name: "docs-examples",
  enforce: "pre",
  resolveId(id, importer) {
    if (id === EXAMPLES_ID) return `\0${EXAMPLES_ID}`;
    // The "!" keeps other plugins from compiling the file by its extension.
    if (id.endsWith("?snippet") && importer)
      return `${SNIPPET}${join(dirname(importer), id.slice(0, -8))}!`;
  },
  async load(id) {
    if (id.startsWith(SNIPPET)) {
      const file = id.slice(SNIPPET.length, -1);
      this.addWatchFile(file);
      const lang = file.split(".").pop() ?? "text";
      const snippet = await highlight(readFileSync(file, "utf8"), lang);
      return `export default ${JSON.stringify(snippet)}`;
    }
    if (id !== `\0${EXAMPLES_ID}`) return;
    const entries = await Promise.all(
      readdirSync(EXAMPLES).map(async (file) => {
        const path = join(EXAMPLES, file);
        this.addWatchFile(path);
        const parts = partsOf(readFileSync(join(COMPONENTS, file), "utf8"));
        const snippet = await highlight(readFileSync(path, "utf8"), "tsx");
        return [basename(file, ".tsx"), { ...snippet, parts }] as const;
      })
    );
    return `export default ${JSON.stringify(Object.fromEntries(entries))}`;
  },
});
