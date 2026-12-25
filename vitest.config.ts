import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react-swc";
import path from "path";

// Unit tests run in jsdom. The "@" alias mirrors vite.config.ts so tests import like the app.
// passWithNoTests stays false on purpose: an empty suite must fail, not pass silently.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: [
      { find: "@", replacement: path.resolve(__dirname, "./src") },
      // The edge functions load their libraries by address. The tests use the installed ones, and
      // supabase/functions/functions.wiring.test.ts checks that the versions are the same.
      { find: /^https:\/\/esm\.sh\/((?:@[^/@]+\/)?[^/@]+)@[\d.]+/, replacement: "$1" },
    ],
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}", "supabase/**/*.test.ts"],
    passWithNoTests: false,
    // Everything on, as in the browser tests; src/lib/site.test.tsx covers the switches being off.
    env: { VITE_EMAIL_SIGN_UP: "on", VITE_AI_TOOLS: "on" },
  },
});
