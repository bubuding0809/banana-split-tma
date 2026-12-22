// Inlines the build into dist/ui-gallery.html so it can be uploaded and opened
// on a phone as a single file.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

const read = (ext) => {
  const file = readdirSync("dist/assets").find((name) => name.endsWith(ext));
  if (!file) throw new Error(`No ${ext} file in dist/assets`);
  return readFileSync(`dist/assets/${file}`, "utf8");
};

const js = read(".js").replaceAll("</script", "<\\/script");
const css = read(".css");
const html = readFileSync("dist/index.html", "utf8")
  .replace(/<script[^>]*src=[^>]*><\/script>/, "")
  .replace(/<link[^>]*stylesheet[^>]*>/, "")
  // Functions, because "$&" in the bundle would be read as a pattern.
  .replace("</head>", () => `<style>${css}</style></head>`)
  .replace("</body>", () => `<script type="module">${js}</script></body>`);

writeFileSync("dist/ui-gallery.html", html);
console.log(`dist/ui-gallery.html, ${Math.round(html.length / 1024)} KB`);
