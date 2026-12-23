import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react-swc";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Two copies of React break hooks.
  resolve: { dedupe: ["react", "react-dom"] },
  server: { port: 5180, strictPort: true, host: "127.0.0.1" },
  preview: { port: 5181, strictPort: true, host: "127.0.0.1" },
});
