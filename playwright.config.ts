import { defineConfig, devices } from "@playwright/test";

// Browser tests (roadmap Q6 and Q7). Run by the "e2e" job in CI against a real, temporary Supabase
// started there with the Supabase CLI; they are not meant for a laptop that is short of memory.
// They need VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, for the build and for the tests.
//
// No retries on purpose: a test that passes only sometimes should be seen and fixed.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 4 : 1,
  retries: 0,
  forbidOnly: true,
  timeout: 45_000,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:8080",
    contextOptions: { reducedMotion: "reduce" },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "desktop", testMatch: /journeys/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "phone", testMatch: /journeys/, use: { ...devices["Pixel 7"] } },
    { name: "api", testMatch: /api/ },
    // Sets its own screen sizes.
    { name: "pages", testMatch: /pages/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run preview -- --port 8080 --strictPort",
    url: "http://localhost:8080",
    reuseExistingServer: false,
  },
});
