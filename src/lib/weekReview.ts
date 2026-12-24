import type { Plan } from "./planner";
import { addDays } from "./localDate";
import { between, subjectTotals, toMinutes, type StudySession } from "./studyStats";

// The weekly review (roadmap ST18, decision D41). A subject id of "" stands for work without a subject.

export interface WeekRow {
  subjectId: string;
  /** Null when no plan was accepted for the week. */
  planned: number | null;
  done: number;
}
type SavedPlan = { week_start: string; subject_id: string | null; minutes: number };

const inWeek = (sessions: StudySession[], start: string) => between(sessions, start, addDays(start, 6));

/** Planned and studied minutes of a week for each subject, the largest gap first. */
export function weekRows(saved: SavedPlan[], sessions: StudySession[], start: string): WeekRow[] {
  const plan = new Map(saved.filter((row) => row.week_start === start).map((row) => [row.subject_id ?? "", row.minutes]));
  const done = new Map(subjectTotals(inWeek(sessions, start)).map(({ key, seconds }) => [key, toMinutes(seconds)]));
  return [...new Set([...plan.keys(), ...done.keys()])]
    .map((subjectId) => ({ subjectId, planned: plan.size === 0 ? null : plan.get(subjectId) ?? 0, done: done.get(subjectId) ?? 0 }))
    .sort((a, b) => ((b.planned ?? 0) - b.done) - ((a.planned ?? 0) - a.done));
}

/** Less than four fifths of a finished week's plan. Small gaps are normal and not worth a warning. */
export const isBehind = ({ planned, done }: WeekRow): boolean => planned !== null && done < planned * 0.8;

/**
 * Minutes for each subject that the calculated plan holds for a week. Of a week that has begun, the time
 * studied before today is part of it: the plan starts today and has taken that time off already.
 */
export function planOfWeek(plan: Plan, sessions: StudySession[], start: string, today: string): Map<string, number> {
  const minutes = new Map<string, number>();
  const add = (subjectId: string, more: number) => {
    if (more > 0) minutes.set(subjectId, (minutes.get(subjectId) ?? 0) + more);
  };
  for (const { key, seconds } of subjectTotals(inWeek(sessions, start).filter(({ date }) => date < today))) add(key, toMinutes(seconds));
  for (const { blocks } of plan.days.filter(({ date }) => date >= start && date <= addDays(start, 6))) {
    for (const block of blocks) add(block.subjectId ?? "", block.minutes);
  }
  return minutes;
}
