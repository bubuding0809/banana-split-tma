import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    // The e2e scripts in the same folder need a running API and a database.
    include: ["tests/**/*.test.ts"],
  },
});
