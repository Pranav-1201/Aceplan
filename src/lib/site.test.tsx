import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// What a build does when nobody has set the switches (roadmap Phase 5, decision D33).
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: null } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("switches", () => {
  it("are off unless they say on", async () => {
    for (const value of ["", "off", "true"]) {
      vi.resetModules();
      vi.stubEnv("VITE_EMAIL_SIGN_UP", value);
      vi.stubEnv("VITE_AI_TOOLS", value);
      const site = await import("./site");
      expect([site.EMAIL_SIGN_UP, site.AI_TOOLS], value).toEqual([false, false]);
    }
  });

  it("leave Google as the only way in when email is off", async () => {
    vi.stubEnv("VITE_EMAIL_SIGN_UP", "");
    const { default: Auth } = await import("@/pages/Auth");
    render(<MemoryRouter><Auth /></MemoryRouter>);
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "terms" })).toHaveAttribute("href", "/terms");
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});

describe("the functions that cost money", () => {
  const NAMES = ["draft-flashcards", "generate-ai-notes", "generate-ai-quiz", "grade-ai-quiz", "parse-timetable", "refine-ai-notes"];

  // The endpoint checks the sign-in, the switch and the budget; supabase/functions/ai.test.ts tests that.
  it.each(NAMES)("%s reaches the AI only through the shared endpoint", (name) => {
    const code = readFileSync(`supabase/functions/${name}/index.ts`, "utf8");
    expect(code).toContain(`Deno.serve(aiEndpoint("${name}", `);
    expect(code).not.toMatch(/fetch\(|Deno\.env/);
  });
});
