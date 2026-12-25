import { defineConfig, devices } from "@playwright/test";
import { testDatabaseUrl } from "./tests/test-db";

const PORT = 3100;

/** Runs against a production build, so run `npm run build` first. */
export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : 4,
  reporter: process.env.CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [
    { name: "desktop", testIgnore: /mobile/, use: { ...devices["Desktop Chrome"] } },
    {
      name: "mobile",
      testMatch: /mobile/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true },
    },
  ],
  webServer: {
    command: `npx tsx tests/e2e/prepare-db.ts && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}/api/health`,
    env: { DATABASE_URL: testDatabaseUrl("foliovault_e2e"), APP_PASSWORD: "" },
    // Never reuse a server: it could be connected to someone's real library.
    reuseExistingServer: false,
    timeout: 90_000,
  },
});
