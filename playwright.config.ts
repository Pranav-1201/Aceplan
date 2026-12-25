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
    // Requests without a page.
    { name: "api", testMatch: /(api|site)\.spec/ },
    // Sets its own screen sizes.
    { name: "pages", testMatch: /pages/, use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: [{ command: "node e2e/ai-provider.mjs", url: "http://localhost:9998", reuseExistingServer: false }, {
    // The host's own local server, so that _headers, _redirects and 404.html are tested as they will be
    // served. It is not installed with the project: only this job needs it.
    command: "npx --yes wrangler@4.177.0 pages dev dist --port 8080",
    env: { WRANGLER_SEND_METRICS: "false" },
    url: "http://localhost:8080",
    timeout: 120_000,
    reuseExistingServer: false,
  }],
});
