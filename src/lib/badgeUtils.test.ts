import { describe, expect, it, vi } from "vitest";
import { Constants } from "@/integrations/supabase/types";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));

import { BADGE_INFO } from "@/lib/badgeUtils";

describe("BADGE_INFO", () => {
  it("covers exactly the badge_type values the database enum defines", () => {
    // Guards against code and schema drifting apart: a badge the UI knows but the database
    // rejects (or the reverse) would fail at runtime for users.
    expect(Object.keys(BADGE_INFO).sort()).toEqual([...Constants.public.Enums.badge_type].sort());
  });

  it("gives every badge a name, description and icon", () => {
    for (const [type, info] of Object.entries(BADGE_INFO)) {
      expect(info.name, `${type} name`).not.toBe("");
      expect(info.description, `${type} description`).not.toBe("");
      expect(info.icon, `${type} icon`).not.toBe("");
    }
  });
});
