/// <reference types="node" />
import { defineConfig, devices } from "@playwright/test";

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * See https://playwright.dev/docs/test-configuration.
 */
export default defineConfig({
  testDir: "./tests",
  /* Run tests in files in parallel */
  fullyParallel: true,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: "dot",
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  timeout: 60_000,
  use: {
    /* Base URL to use in actions like `await page.goto('')`. */
    // baseURL: 'http://localhost:3000',

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: "on-first-retry",
  },

  /* Configure projects for major browsers */
  projects: [
    {
      name: "chromium",
      // Senza scheda grafica il Chromium dei test non ha WebGPU, e il gioco si ferma alla pagina che lo dice.
      use: { ...devices["Desktop Chrome"], launchOptions: { args: ["--enable-gpu"] } },
    },
  ],

  /* Run your local dev server before starting the tests */
  // PORTA: un altro server di sviluppo (un altro worktree) può tenere la 5173, e i test lo riuserebbero.
  webServer: {
    command: `npm run dev -- --port ${process.env.PORTA ?? "5173"} --strictPort`,
    url: `http://localhost:${process.env.PORTA ?? "5173"}/mark-play/`,
    reuseExistingServer: true,
  },
});
