import { addDays, computeStreak, parseLocalDate } from "@/lib/localDate";

// Sums over finished study sessions (roadmap F17). `duration` is in seconds and `date` is the student's
// own calendar day. Seconds are added first and turned into minutes once at the end, so every total on
// the page agrees with the sum of the sessions to the minute.
export interface StudySession {
  subject_id: string | null;
  date: string;
  duration: number;
}

export type Total = { key: string; seconds: number };

export const toMinutes = (seconds: number): number => Math.floor(seconds / 60);

/** "45 min", "3 h" or "3 h 20 min". */
export function formatStudyTime(seconds: number): string {
  const minutes = toMinutes(seconds);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

export const totalSeconds = (sessions: StudySession[]): number =>
  sessions.reduce((sum, session) => sum + session.duration, 0);

export const between = <T extends { date: string }>(sessions: T[], first: string, last: string): T[] =>
  sessions.filter(({ date }) => date >= first && date <= last);

/** The first day of the week this day is in. `firstDay` is the weekday a week begins with, 0 for Sunday. */
export const weekStart = (day: string, firstDay = 1): string => addDays(day, -((parseLocalDate(day).getDay() - firstDay + 7) % 7));

/** One total for each of `count` days, starting at `first`. Days without study are 0. */
export function dayTotals(sessions: StudySession[], first: string, count: number): Total[] {
  return Array.from({ length: count }, (_, i) => {
    const day = addDays(first, i);
    return { key: day, seconds: totalSeconds(between(sessions, day, day)) };
  });
}

/** One total for each of the last `count` weeks, oldest first; the last one is the current week. */
export function weekTotals(sessions: StudySession[], today: string, count: number, firstDay = 1): Total[] {
  const current = weekStart(today, firstDay);
  return Array.from({ length: count }, (_, i) => {
    const first = addDays(current, 7 * (i - count + 1));
    return { key: first, seconds: totalSeconds(between(sessions, first, addDays(first, 6))) };
  });
}

/** One total for each subject, longest first. The key is the subject id, or "" for a deleted subject. */
export function subjectTotals(sessions: StudySession[]): Total[] {
  const totals = new Map<string, number>();
  for (const { subject_id, duration } of sessions) {
    totals.set(subject_id ?? "", (totals.get(subject_id ?? "") ?? 0) + duration);
  }
  return [...totals].map(([key, seconds]) => ({ key, seconds })).sort((a, b) => b.seconds - a.seconds);
}

/** Days in a row with study, up to today or yesterday. */
export const streak = (sessions: StudySession[], today: string): number =>
  computeStreak([...new Set(sessions.map(({ date }) => date))].sort().reverse(), today);
