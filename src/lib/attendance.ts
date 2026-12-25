import { addDays, parseLocalDate, toLocalDateString } from "./localDate";

// Attendance arithmetic (roadmap ST14, decision D42). Cancelled classes do not count.

export type Status = "present" | "absent" | "cancelled";

export interface Attendance {
  held: number;
  present: number;
  /** Null before the first class. */
  percent: number | null;
  /** How many of the next classes can be missed while staying at the minimum. Never below 0. */
  canMiss: number;
  /** Classes to attend in a row to get back to the minimum; 0 when not below it, null when it cannot be reached. */
  toRecover: number | null;
}

export function attendanceOf(rows: { status: string }[], minimum: number): Attendance {
  const present = rows.filter(({ status }) => status === "present").length;
  const held = present + rows.filter(({ status }) => status === "absent").length;
  // Whole numbers on both sides, so that exactly the minimum is not lost to rounding.
  const below = 100 * present < minimum * held;
  return {
    held,
    present,
    percent: held === 0 ? null : (100 * present) / held,
    canMiss: Math.max(0, Math.floor((100 * present) / minimum) - held),
    toRecover: !below ? 0 : minimum === 100 ? null : Math.ceil((minimum * held - 100 * present) / (100 - minimum)),
  };
}

type Period = { id: string; subject_id: string | null; day_of_week: number; start_time: string; created_at: string };

/** Classes of the six days before today without a mark, newest day first. Not from before they were in the timetable. */
export function unmarkedClasses<P extends Period>(periods: P[], marks: { period_id: string | null; date: string }[], today: string): { period: P; date: string }[] {
  const marked = new Set(marks.map((mark) => `${mark.period_id} ${mark.date}`));
  return [1, 2, 3, 4, 5, 6].flatMap((back) => {
    const date = addDays(today, -back);
    return periods
      .filter((period) => period.subject_id && period.day_of_week === parseLocalDate(date).getDay()
        && toLocalDateString(new Date(period.created_at)) <= date && !marked.has(`${period.id} ${date}`))
      .sort((a, b) => a.start_time.localeCompare(b.start_time))
      .map((period) => ({ period, date }));
  });
}
