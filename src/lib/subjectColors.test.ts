// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SUBJECT_COLORS, nearestSubjectColor, subjectColor } from "./subjectColors";

describe("subject colours", () => {
  it("keeps each colour of the set as itself, whatever the letter case", () => {
    for (const color of SUBJECT_COLORS) {
      expect(nearestSubjectColor(color.value).name).toBe(color.name);
      expect(nearestSubjectColor(color.value.toLowerCase()).name).toBe(color.name);
    }
  });

  it("finds the nearest hue for colours the older pickers offered", () => {
    const old = { "#F59E0B": "Amber", "#14B8A6": "Green", "#6366F1": "Violet", "#A855F7": "Violet", "#84CC16": "Amber" };
    for (const [saved, name] of Object.entries(old)) expect(nearestSubjectColor(saved).name, saved).toBe(name);
  });

  it("measures hue around the circle, so a red just below 360 degrees is red", () => {
    expect(nearestSubjectColor("#FF0011").name).toBe("Red");
  });

  it("falls back to blue for a missing, grey or broken value", () => {
    for (const saved of [null, undefined, "", "#808080", "red", "#12345"]) expect(nearestSubjectColor(saved).name).toBe("Blue");
  });

  it("draws with the theme token and never with the saved value", () => {
    expect(subjectColor("#3B82F6")).toBe("hsl(var(--subject-blue))");
  });
});
