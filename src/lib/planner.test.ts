import { describe, expect, it } from "vitest";
import { addDays } from "./localDate";
import { makePlan, progress, type PlanInput } from "./planner";

const TODAY = "2027-03-01"; // a Monday
const daily = (minutes: number) => Array(7).fill(minutes) as number[];
const base: PlanInput = {
  today: TODAY, subjects: [], exams: [], exam_subjects: [], exam_topics: [], topics: [], assignments: [], sessions: [],
  studyMinutes: daily(120),
};
const subject = (id: string, estimated_minutes: number | null = null) => ({ id, name: id, estimated_minutes, is_active: true });
const topic = (id: string, subject_id: string, estimated_minutes: number, confidence = "new", position = 0) =>
  ({ id, subject_id, name: id, confidence, estimated_minutes, position });
const exam = (id: string, inDays: number) => ({ id, title: id, exam_date: addDays(TODAY, inDays) });
const assignment = (id: string, inDays: number, estimated_minutes: number, done_at: string | null = null) =>
  ({ id, subject_id: null, title: id, due_date: addDays(TODAY, inDays), estimated_minutes, done_at });
const session = (minutes: number, inDays: number, about: Partial<PlanInput["sessions"][number]>) =>
  ({ subject_id: null, topic_id: null, assignment_id: null, date: addDays(TODAY, inDays), duration: minutes * 60, ...about });
const oneExam = (inDays: number, estimate: number): PlanInput =>
  ({ ...base, subjects: [subject("math", estimate)], exams: [exam("final", inDays)], exam_subjects: [{ exam_id: "final", subject_id: "math" }] });

const perDay = (input: PlanInput) => makePlan(input).days.map((day) => day.blocks.reduce((sum, block) => sum + block.minutes, 0));
const total = (input: PlanInput) => perDay(input).reduce((sum, minutes) => sum + minutes, 0);

describe("makePlan", () => {
  it("is empty without exams and assignments", () => {
    expect(makePlan({ ...base, subjects: [subject("math")] })).toEqual({ days: [], short: [] });
  });

  it("puts everything on today when the exam is tomorrow", () => {
    const plan = makePlan(oneExam(1, 90));
    expect(plan.days.map((day) => day.date)).toEqual([TODAY]);
    expect(plan.days[0].blocks).toMatchObject([{ title: "math", minutes: 90, goal: "final" }]);
    expect(plan.short).toEqual([]);
  });

  it("plans nothing for an exam that is today or over", () => {
    expect(makePlan(oneExam(0, 90)).days).toEqual([]);
    expect(makePlan(oneExam(-3, 90)).days).toEqual([]);
  });

  it("spreads the work evenly and stops the day before the exam", () => {
    const plan = makePlan(oneExam(5, 240));
    // 240 over 5 days is 48, rounded up to an hour. After three such days 60 are left for two days.
    expect(perDay(oneExam(5, 240))).toEqual([60, 60, 60, 30, 30]);
    expect(plan.days[plan.days.length - 1].date).toBe(addDays(TODAY, 4));
  });

  it("says how much does not fit, and still fills every day", () => {
    const plan = makePlan(oneExam(3, 600));
    expect(perDay(oneExam(3, 600))).toEqual([120, 120, 120]);
    expect(plan.short).toEqual([{ goalId: "final", goal: "final", minutes: 240 }]);
  });

  it("says so when there is no free time at all", () => {
    expect(makePlan({ ...oneExam(3, 60), studyMinutes: daily(0) }).short).toEqual([{ goalId: "final", goal: "final", minutes: 60 }]);
  });

  it("asks for more on the days left after a day was missed", () => {
    const input = oneExam(9, 480);
    expect(perDay(input)[0]).toBe(60);
    // The same exam and the same work, three days later and without any study: 480 over 6 days is 80,
    // in half hours 90. Two more missed days leave 480 for 4 days.
    expect(perDay({ ...input, today: addDays(TODAY, 3) })[0]).toBe(90);
    expect(perDay({ ...input, today: addDays(TODAY, 5) })[0]).toBe(120);
  });

  it("asks for less after study, but not on the same day", () => {
    const input = oneExam(9, 480);
    const studied = [session(240, -1, { subject_id: "math" })];
    expect(total({ ...input, sessions: studied })).toBe(240);
    expect(total({ ...input, sessions: [session(240, 0, { subject_id: "math" })] })).toBe(480);
  });

  it("prepares two exams on one day together", () => {
    const input = {
      ...base, subjects: [subject("math", 120), subject("art", 120)], exams: [exam("one", 3), exam("two", 3)],
      exam_subjects: [{ exam_id: "one", subject_id: "math" }, { exam_id: "two", subject_id: "art" }],
    };
    const blocks = makePlan(input).days.flatMap((day) => day.blocks);
    const by = (id: string) => blocks.filter((block) => block.goalId === id).reduce((sum, block) => sum + block.minutes, 0);
    expect([by("one"), by("two")]).toEqual([120, 120]);
    expect(makePlan(input).short).toEqual([]);
  });

  it("works harder early when a later deadline needs it", () => {
    // 2 hours for tomorrow's work and 6 hours for an exam in 4 days: 8 hours in 4 days of 2 hours.
    const input = { ...oneExam(4, 360), assignments: [assignment("essay", 1, 120)] };
    expect(perDay(input)).toEqual([120, 120, 120, 120]);
    expect(makePlan(input).days[0].blocks[0].title).toBe("essay");
    expect(makePlan(input).short).toEqual([]);
  });

  it("never plans more than the free time of a day", () => {
    const weekend = [300, 0, 60, 0, 60, 0, 300];
    const plan = makePlan({ ...oneExam(14, 900), studyMinutes: weekend });
    for (const day of plan.days) expect(day.blocks.reduce((sum, block) => sum + block.minutes, 0)).toBeLessThanOrEqual(day.free);
    expect(plan.short).toEqual([]);
  });

  it("weighs topics by how well they are known", () => {
    const input: PlanInput = {
      ...oneExam(20, 60),
      topics: [topic("solid", "math", 200, "solid"), topic("shaky", "math", 200, "shaky"), topic("new", "math", 200)],
    };
    const blocks = makePlan(input).days.flatMap((day) => day.blocks);
    const by = (id: string) => blocks.filter((block) => block.topicId === id).reduce((sum, block) => sum + block.minutes, 0);
    expect([by("new"), by("shaky"), by("solid")]).toEqual([200, 100, 0]);
    expect(blocks[0].topicId).toBe("new");
  });

  it("keeps a quarter for revision until the topic is solid", () => {
    const input = { ...oneExam(9, 60), topics: [topic("limits", "math", 200)], sessions: [session(500, -2, { subject_id: "math", topic_id: "limits" })] };
    expect(total(input)).toBe(50);
    expect(total({ ...input, topics: [topic("limits", "math", 200, "solid")] })).toBe(0);
  });

  it("spends study without a topic only once", () => {
    const input = {
      ...oneExam(20, 60), topics: [topic("a", "math", 200, "new", 0), topic("b", "math", 200, "new", 1)],
      sessions: [session(150, -1, { subject_id: "math" })],
    };
    expect(total(input)).toBe(50 + 200);
  });

  it("limits an exam to its chosen topics, and to the first exam that has them", () => {
    const topics = [topic("a", "math", 100), topic("b", "math", 100)];
    const input = { ...oneExam(5, 60), topics, exam_topics: [{ exam_id: "final", topic_id: "b" }] };
    expect(makePlan(input).days.flatMap((day) => day.blocks.map((block) => block.topicId))).not.toContain("a");
    const two = { ...input, exams: [...input.exams, exam("resit", 12)], exam_subjects: [...input.exam_subjects, { exam_id: "resit", subject_id: "math" }] };
    expect(total(two)).toBe(200);
  });

  it("does not count study from before the last exam for the next one", () => {
    const input = {
      ...oneExam(9, 200), sessions: [session(200, -20, { subject_id: "math" })],
    };
    expect(total(input)).toBe(50);
    const afterMidterm = { ...input, exams: [...input.exams, exam("midterm", -10)], exam_subjects: [...input.exam_subjects, { exam_id: "midterm", subject_id: "math" }] };
    expect(total(afterMidterm)).toBe(200);
  });

  it("puts a late assignment on today and drops a finished one", () => {
    const plan = makePlan({ ...base, assignments: [assignment("late", -2, 60), assignment("done", 2, 60, "2027-02-28T10:00:00Z")] });
    expect(plan.days).toHaveLength(1);
    expect(plan.days[0].blocks.map((block) => block.title)).toEqual(["late"]);
  });

  it("leaves out archived subjects", () => {
    const input = oneExam(5, 60);
    expect(makePlan({ ...input, subjects: [{ ...input.subjects[0], is_active: false }] }).days).toEqual([]);
  });
});

describe("progress", () => {
  it("counts tagged time for its topic and spreads the rest without counting it twice", () => {
    const block = (topicId: string, minutes: number) =>
      ({ goalId: "e", goal: "e", subjectId: "math", topicId, assignmentId: null, title: topicId, last: TODAY, minutes });
    const today = [session(20, 0, { subject_id: "math", topic_id: "a" }), session(30, 0, { subject_id: "math" })];
    expect(progress([block("a", 30), block("b", 60)], today)).toEqual([30, 20]);
  });
});
