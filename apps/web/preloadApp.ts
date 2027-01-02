import type { Plugin } from "vite";

// The layout and the pages that Telegram opens first, and the expense form.
const ROUTES = [
  "_tma",
  "_tma/home",
  "_tma/chat",
  "_tma/chat.index",
  "_tma/chat.$chatId",
  "_tma/chat.$chatId_.add-expense",
];

/**
 * Loads the code of the first pages together with the main code. The browser
 * would only find out about each of them after running the one before. The
 * public website does not need them.
 */
export const preloadApp = (): Plugin => ({
  name: "preload-app",
  apply: "build",
  transformIndexHtml: {
    order: "post",
    handler(_html, { bundle, chunk: entry }) {
      if (!bundle || !entry) return;
      const files = new Set<string>();
      const add = (file: string) => {
        const chunk = bundle[file];
        if (files.has(file) || file === entry.fileName) return;
        if (chunk?.type !== "chunk") return;
        files.add(file);
        chunk.imports.forEach(add);
      };
      for (const route of ROUTES) {
        // It can share its file with code that other pages use too.
        const page = Object.values(bundle).find(
          (chunk) =>
            chunk.type === "chunk" &&
            chunk.moduleIds.some((id) =>
              id.includes(`/src/routes/${route}.tsx?`)
            )
        );
        // Otherwise a renamed page would only be noticed as a slower app.
        if (!page) throw new Error(`No code found to preload for ${route}`);
        add(page.fileName);
      }
      const list = JSON.stringify([...files].map((file) => `/${file}`));
      return [
        {
          tag: "script",
          injectTo: "head",
          children: `if(/^\\/(home|chat)/.test(location.pathname))for(const href of ${list})document.head.append(Object.assign(document.createElement("link"),{rel:"modulepreload",href}))`,
        },
      ];
    },
  },
});
