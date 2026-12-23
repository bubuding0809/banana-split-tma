// Writes dist/: the public package @banananasplitz/ui, ready for `npm publish`.
// The repo itself imports the source as @repo/ui and does not need this.
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, sep } from "node:path";

const PUBLIC_NAME = "@banananasplitz/ui";
const root = join(import.meta.dirname, "..");
const dist = join(root, "dist");
const source = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));

rmSync(dist, { recursive: true, force: true });
execFileSync("pnpm", ["exec", "tsc", "-p", "tsconfig.package.json"], {
  cwd: root,
  stdio: "inherit",
});

// `@repo/ui/lib/utils` and `./amount` only resolve in this repo.
const resolveImport = (file, specifier) => {
  const target = specifier.startsWith("@repo/ui/")
    ? join(dist, specifier.slice("@repo/ui/".length))
    : join(dirname(file), specifier);
  if (!existsSync(`${target}.js`))
    throw new Error(`${relative(dist, file)}: cannot resolve ${specifier}`);
  const path = relative(dirname(file), `${target}.js`).split(sep).join("/");
  return path.startsWith(".") ? path : `./${path}`;
};

for (const name of readdirSync(dist, { recursive: true })) {
  const file = join(dist, name);
  if (!/\.(js|d\.ts)$/.test(name)) continue;
  const code = readFileSync(file, "utf8").replace(
    /(\bfrom\s*|\bimport\s*\(?\s*)"((?:@repo\/ui\/|\.\.?\/)[^"]+)"/g,
    (_, keyword, specifier) => `${keyword}"${resolveImport(file, specifier)}"`
  );
  // Next.js renders on the server unless a file opts out. Plain helpers in
  // lib/ work on both sides.
  const isClient = name.endsWith(".js") && !name.startsWith(`lib${sep}`);
  writeFileSync(file, isClient ? `"use client";\n${code}` : code);
}

mkdirSync(join(dist, "styles"), { recursive: true });
writeFileSync(
  join(dist, "styles/globals.css"),
  readFileSync(join(root, "src/styles/globals.css"), "utf8").replaceAll(
    "@repo/ui",
    PUBLIC_NAME
  )
);
for (const file of ["README.md", "CHANGELOG.md", "LICENSE"])
  copyFileSync(join(root, "npm", file), join(dist, file));

const entry = (path) => ({
  types: `./${path}.d.ts`,
  default: `./${path}.js`,
});
writeFileSync(
  join(dist, "package.json"),
  `${JSON.stringify(
    {
      name: PUBLIC_NAME,
      version: source.version,
      description:
        "React components that look like native Telegram for iOS. Built on Base UI and Tailwind CSS v4.",
      keywords: [
        "telegram",
        "telegram-mini-apps",
        "tma",
        "react",
        "components",
        "ios",
        "tailwindcss",
        "base-ui",
      ],
      license: "MIT",
      homepage: "https://bubuding0809.github.io/banana-split-tma/",
      repository: {
        type: "git",
        url: "git+https://github.com/bubuding0809/banana-split-tma.git",
        directory: "packages/ui",
      },
      type: source.type,
      sideEffects: source.sideEffects,
      exports: {
        "./globals.css": "./styles/globals.css",
        "./components/*": entry("components/*"),
        "./hooks/*": entry("hooks/*"),
        "./lib/*": entry("lib/*"),
        "./telegram": entry("telegram/index"),
      },
      dependencies: source.dependencies,
      peerDependencies: source.peerDependencies,
      peerDependenciesMeta: source.peerDependenciesMeta,
      publishConfig: { access: "public" },
    },
    null,
    2
  )}\n`
);

const leftover = readdirSync(dist, { recursive: true }).filter(
  (name) =>
    /\.(js|ts|css|md|json)$/.test(name) &&
    /@repo\/|workspace:/.test(readFileSync(join(dist, name), "utf8"))
);
if (leftover.length > 0)
  throw new Error(`Still mentions this repo: ${leftover.join(", ")}`);
console.log(`${PUBLIC_NAME}@${source.version} is in packages/ui/dist`);
