import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  projects: [
    { name: "chromium", use: { browserName: "chromium" } },
    {
      name: "firefox",
      use: { browserName: "firefox" },
      // Only standalone, offline web APIs. The extension harness starts its
      // own Chromium profile with a test key and must never claim a Gecko pass.
      testMatch: /(?:skin-conversion|preview|editor-raster)\.spec\.ts$/,
    },
  ],
  reporter: [["list"], ["html", { open: "never" }]],
  use: { trace: "retain-on-failure", screenshot: "only-on-failure" },
});
