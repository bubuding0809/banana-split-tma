import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";
import { docsExamples } from "./docs-plugin";

export default defineConfig({
  plugins: [react(), tailwindcss(), docsExamples()],
  // GitHub Pages serves the site from a subfolder.
  base: "./",
  // Two copies of React break hooks.
  resolve: { dedupe: ["react", "react-dom"] },
  build: {
    rollupOptions: { input: ["index.html", "gallery.html", "preview.html"] },
  },
  server: { port: 5180, strictPort: true, host: "127.0.0.1" },
  preview: { port: 5181, strictPort: true, host: "127.0.0.1" },
});
