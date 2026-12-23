import { config } from "@repo/eslint-config/react-internal";

/** @type {import("eslint").Linter.Config[]} */
export default [
  { ignores: ["dist", "test-results", "playwright-report"] },
  ...config,
  { files: ["scripts/**"], languageOptions: { globals: { console: true } } },
];
