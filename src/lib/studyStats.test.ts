// @vitest-environment node
import { describe, expect, it } from "vitest";
import { dayTotals, formatStudyTime, streak, subjectTotals, totalSeconds, weekStart, weekTotals } from "./studyStats";

const session = (date: string, duration: number, subject_id: string | null = "a") => ({ date, duration, subject_id });

describe("study statistics", () => {
  it("writes a duration the way people say it", () => {
    expect([0, 59, 2700, 3600, 12_000].map(formatStudyTime)).toEqual(["0 min", "0 min", "45 min", "1 h", "3 h 20 min"]);
  });

  it("starts the week on Monday, also for a Sunday and across a new year", () => {
    expect(weekStart("2026-12-21")).toBe("2026-12-21");
    expect(weekStart("2026-12-27")).toBe("2026-12-21");
    expect(weekStart("2027-01-01")).toBe("2026-12-28");
  });

  it("does not lose the odd seconds of short sessions", () => {
    // Three sessions of 90 seconds are 4.5 minutes; rounding each one down first would give 3.
    const sessions = [1, 2, 3].map(() => session("2026-12-24", 90));
    expect(formatStudyTime(totalSeconds(sessions))).toBe("4 min");
    expect(dayTotals(sessions, "2026-12-24", 1)[0].seconds).toBe(270);
  });

  it("puts each session in its own day and week", () => {
    const sessions = [session("2026-12-20", 60), session("2026-12-21", 120), session("2026-12-27", 240), session("2026-12-28", 480)];
    expect(dayTotals(sessions, "2026-12-21", 7).map((d) => d.seconds)).toEqual([120, 0, 0, 0, 0, 0, 240]);
    expect(weekTotals(sessions, "2026-12-24", 2)).toEqual([
      { key: "2026-12-14", seconds: 60 },
      { key: "2026-12-21", seconds: 360 },
    ]);
  });

  it("adds up to the same total by subject, a deleted subject included", () => {
    const sessions = [session("2026-12-21", 60), session("2026-12-22", 600, "b"), session("2026-12-22", 30, null)];
    const totals = subjectTotals(sessions);
    expect(totals.map((t) => t.key)).toEqual(["b", "a", ""]);
    expect(totals.reduce((sum, t) => sum + t.seconds, 0)).toBe(totalSeconds(sessions));
  });

  it("counts a day with several sessions once in the streak", () => {
    const sessions = ["2026-12-23", "2026-12-24", "2026-12-24", "2026-12-21"].map((day) => session(day, 60));
    expect(streak(sessions, "2026-12-24")).toBe(2);
  });
});
