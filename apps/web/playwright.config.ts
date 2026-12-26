import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.LAB_E2E_PORT ?? 3210);
// Set this to use an installed Chromium instead of the one Playwright downloads.
const executablePath = process.env.LAB_CHROMIUM;

// These set their own widths or don’t depend on the window.
const oneWindow = /(layout|planned|labs-api)\.spec\.ts/;

/** The tests run against a production build that also contains the template fixture. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
    launchOptions: executablePath ? { executablePath, args: ["--no-sandbox", "--headless=shell"] } : {},
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    {
      name: "tablet",
      testIgnore: oneWindow,
      use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, hasTouch: true },
    },
    {
      name: "phone",
      testIgnore: oneWindow,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
  webServer: {
    command: `next build && next start -p ${port}`,
    url: `http://localhost:${port}`,
    timeout: 180_000,
    reuseExistingServer: !process.env.CI,
    env: {
      LAB_SHOW_DEV_CONTENT: "1",
      LAB_DIST_DIR: ".next-e2e",
      NEXT_TELEMETRY_DISABLED: "1",
      // Without a lab runner, unless the live tests ask for one that is already running.
      ...(!process.env.LAB_E2E_LIVE && { LAB_RUNNER_FILE: "no-runner" }),
    },
  },
});
