import { describe, expect, it } from "vitest";
import type { Plan } from "./planner";
import { isBehind, planOfWeek, weekRows } from "./weekReview";

const session = (subject_id: string | null, date: string, minutes: number) => ({ subject_id, date, duration: minutes * 60 });
// Monday 4 January 2027.
const START = "2027-01-04";

describe("weekRows", () => {
  it("compares the accepted plan with what was studied, the largest gap first", () => {
    const saved = [
      { week_start: START, subject_id: "maths", minutes: 100 },
      { week_start: START, subject_id: "art", minutes: 60 },
      { week_start: "2026-12-28", subject_id: "maths", minutes: 999 },
    ];
    const sessions = [session("maths", START, 20), session("maths", "2027-01-10", 25), session("art", "2027-01-05", 50),
      session("music", "2027-01-05", 30), session("maths", "2027-01-11", 500)];
    expect(weekRows(saved, sessions, START)).toEqual([
      { subjectId: "maths", planned: 100, done: 45 },
      { subjectId: "art", planned: 60, done: 50 },
      { subjectId: "music", planned: 0, done: 30 },
    ]);
  });
  it("does not invent a plan for a week without one", () => {
    expect(weekRows([], [session("maths", START, 20)], START)).toEqual([{ subjectId: "maths", planned: null, done: 20 }]);
  });
  it("calls a subject behind below four fifths", () => {
    const row = (planned: number | null, done: number) => isBehind({ subjectId: "a", planned, done });
    expect([row(100, 79), row(100, 80), row(null, 0), row(0, 0)]).toEqual([true, false, false, false]);
  });
});

it("takes a week out of the plan, with the time already studied in it", () => {
  const block = (subjectId: string | null, minutes: number) => ({ subjectId, minutes }) as Plan["days"][number]["blocks"][number];
  const plan: Plan = {
    short: [],
    days: [
      { date: "2027-01-06", free: 60, blocks: [block("maths", 30), block(null, 30)] },
      { date: "2027-01-10", free: 60, blocks: [block("maths", 60)] },
      { date: "2027-01-11", free: 60, blocks: [block("maths", 45)] },
    ],
  };
  const sessions = [session("maths", "2027-01-05", 40), session("maths", "2027-01-06", 15), session("maths", "2027-01-03", 99)];
  expect([...planOfWeek(plan, sessions, START, "2027-01-06")]).toEqual([["maths", 130], ["", 30]]);
  expect([...planOfWeek(plan, sessions, "2027-01-11", "2027-01-06")]).toEqual([["maths", 45]]);
});
