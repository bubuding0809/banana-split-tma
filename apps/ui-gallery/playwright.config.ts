import { defineConfig, devices } from "@playwright/test";

const phone = {
  // iPhone 17 Pro. The native measurements come from this size.
  viewport: { width: 402, height: 874 },
  deviceScaleFactor: 3,
  hasTouch: true,
};

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: "http://127.0.0.1:5181", trace: "retain-on-failure" },
  webServer: {
    command: "pnpm exec vite build && pnpm exec vite preview",
    url: "http://127.0.0.1:5181",
    reuseExistingServer: false,
    timeout: 120_000,
  },
  projects: [
    { name: "webkit", use: { ...devices["Desktop Safari"], ...phone } },
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...phone } },
  ],
});
