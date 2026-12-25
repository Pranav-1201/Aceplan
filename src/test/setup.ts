// Adds DOM matchers such as toBeInTheDocument() to Vitest's expect. Loaded by vitest.config.ts.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Testing Library only removes rendered components between tests by itself when Vitest globals
// are on. They are off here, so do it explicitly; otherwise one test's page leaks into the next.
afterEach(() => {
  cleanup();
});

// A fixed region, so that dates in tests read the same on every machine (src/lib/format.ts).
// The tests of the edge functions run without a browser, so there is no window.
if (typeof window !== "undefined") {
  Object.defineProperty(window.navigator, "languages", { value: ["en-GB"], configurable: true });
}
