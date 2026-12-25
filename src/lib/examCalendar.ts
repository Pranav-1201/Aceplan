import { addDays, daysUntil } from "@/lib/localDate";

// The data behind the exam calendar (docs/DECISIONS.md D24): every exam is a row on one shared run of
// days, so their distances can be compared at a glance.
export interface CalendarExam {
  id: string;
  title: string;
  date: string;
  subjects: { id: string; name: string; color: string | null }[];
}

export interface StudyDay {
  subject_id: string | null;
  date: string;
  duration: number;
}

/** Study the planner has set for an exam on a later day. */
export interface PlannedDay {
  examId: string;
  date: string;
  /** Seconds, like the time studied. */
  duration: number;
}

export interface CalendarRow {
  exam: CalendarExam;
  daysLeft: number;
  /** Seconds studied for this exam's subjects, one value per day of the calendar. */
  studied: number[];
  /** Seconds planned for this exam, one value per day; only from today on. */
  planned: number[];
  /** Position of the exam in the calendar, or null when it is later than the last day shown. */
  examDay: number | null;
}

export const DAYS_BACK = 13;
const MIN_AHEAD = 14;
const MAX_AHEAD = 42;

export function examCalendar(exams: CalendarExam[], study: StudyDay[], today: string, plan: PlannedDay[] = []) {
  const upcoming = exams.filter((exam) => exam.date >= today).sort((a, b) => a.date.localeCompare(b.date));
  const furthest = Math.max(MIN_AHEAD, ...upcoming.map((exam) => daysUntil(exam.date, today)));
  const ahead = Math.min(MAX_AHEAD, furthest);
  const days = Array.from({ length: DAYS_BACK + 1 + ahead }, (_, i) => addDays(today, i - DAYS_BACK));

  const rows: CalendarRow[] = upcoming.map((exam) => {
    const subjects = new Set(exam.subjects.map(({ id }) => id));
    const studied = days.map((day) =>
      study.reduce((sum, s) => (s.date === day && s.subject_id && subjects.has(s.subject_id) ? sum + s.duration : sum), 0),
    );
    const planned = days.map((day) => plan.reduce((sum, p) => (p.examId === exam.id && p.date === day ? sum + p.duration : sum), 0));
    const daysLeft = daysUntil(exam.date, today);
    return { exam, daysLeft, studied, planned, examDay: daysLeft <= ahead ? DAYS_BACK + daysLeft : null };
  });
  return { days, rows, longest: Math.max(1, ...rows.flatMap((row) => [...row.studied, ...row.planned])) };
}
