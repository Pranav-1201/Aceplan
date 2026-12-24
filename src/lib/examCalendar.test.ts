// @vitest-environment node
import { describe, expect, it } from "vitest";
import { DAYS_BACK, examCalendar } from "./examCalendar";

const today = "2026-12-24";
const exam = (id: string, date: string, subject = id) => ({ id, title: id, date, subjects: [{ id: subject, name: subject, color: null }] });

describe("exam calendar", () => {
  it("leaves out past exams and sorts the others by date, today included", () => {
    const { rows } = examCalendar([exam("late", "2027-01-10"), exam("past", "2026-12-23"), exam("now", today)], [], today);
    expect(rows.map((row) => [row.exam.id, row.daysLeft])).toEqual([["now", 0], ["late", 17]]);
  });

  it("puts every exam on the same days", () => {
    const { days, rows } = examCalendar([exam("a", "2026-12-30"), exam("b", "2027-01-13")], [], today);
    expect(days[DAYS_BACK]).toBe(today);
    expect(days.at(-1)).toBe("2027-01-13");
    for (const row of rows) expect(days[row.examDay!]).toBe(row.exam.date);
  });

  it("does not stretch for an exam that is months away", () => {
    const { days, rows } = examCalendar([exam("far", "2027-06-01")], [], today);
    expect(days).toHaveLength(DAYS_BACK + 1 + 42);
    expect(rows[0].examDay).toBeNull();
  });

  it("counts study only for the subjects of that exam", () => {
    const study = [
      { subject_id: "a", date: "2026-12-23", duration: 600 },
      { subject_id: "a", date: "2026-12-23", duration: 300 },
      { subject_id: "b", date: "2026-12-23", duration: 50 },
      { subject_id: null, date: "2026-12-23", duration: 999 },
    ];
    const { rows, longest } = examCalendar([exam("a", "2026-12-30")], study, today);
    expect(rows[0].studied[DAYS_BACK - 1]).toBe(900);
    expect(rows[0].studied.reduce((x, y) => x + y)).toBe(900);
    expect(longest).toBe(900);
  });

  it("puts planned study on its own exam only", () => {
    const plan = [{ examId: "a", date: "2026-12-26", duration: 1800 }, { examId: "a", date: "2026-12-26", duration: 1800 }];
    const { rows, longest } = examCalendar([exam("a", "2026-12-30"), exam("b", "2026-12-31", "a")], [], today, plan);
    expect(rows[0].planned[DAYS_BACK + 2]).toBe(3600);
    expect(rows[1].planned.every((seconds) => seconds === 0)).toBe(true);
    expect(longest).toBe(3600);
  });
});
