// Study timer state, kept as pure functions over one `study_sessions` row.
//
// Why this exists (roadmap B15 / C10): the timer used to keep its truth in localStorage and write
// "backup" rows on the side, so Pause lost the row id and the next backup inserted a second row
// with the whole elapsed time. Now ONE row per session is the truth, created at Start and updated
// on Pause, Resume and Stop. A partial unique index in the database (migration
// 20261118000000_study_session_status.sql) allows only one open row per user, so even a second
// browser tab cannot create a duplicate.
//
// Accounting model: `duration` is the seconds already banked. While status is "running",
// `resumed_at` is the instant the current stretch began, and elapsed = duration + time since
// resumed_at. Nothing here reads the clock; callers pass `now` (epoch ms), which keeps this file
// free of time zones and makes it testable. Called by src/hooks/useTimer.ts.

// "abandoned" marks old backup rows from before this redesign; the timer never creates one.
export type SessionStatus = "running" | "paused" | "completed" | "abandoned";

/** The fields of a `study_sessions` row that the timer needs. */
export interface TimerRow {
  status: SessionStatus;
  duration: number;
  resumed_at: string | null;
}

/** Whole seconds studied so far. Rounds down; never less than the banked duration. */
export function elapsedSeconds(row: TimerRow, now: number): number {
  const resumed = row.resumed_at ? Date.parse(row.resumed_at) : NaN;
  // Only a running row accrues time. A missing or unreadable timestamp must not produce NaN
  // seconds, so fall back to what is already banked.
  if (row.status !== "running" || Number.isNaN(resumed)) return row.duration;
  // A clock that moved backwards must not subtract time already studied.
  return row.duration + Math.max(0, Math.floor((now - resumed) / 1000));
}

/**
 * Seconds that this session may still have on its day. The database refuses more than 24 hours for one date
 * (validate_daily_study_time), so a timer forgotten for longer could otherwise never be paused or stopped.
 */
export function roomInDay(
  session: { id: string; date: string },
  sessions: { id: string; date: string; status: string; duration: number }[],
): number {
  const others = sessions.filter((row) => row.id !== session.id && row.date === session.date && row.status !== "abandoned");
  return Math.max(0, 86_400 - others.reduce((sum, row) => sum + row.duration, 0));
}

/** What the student is studying. */
export interface StudyTarget {
  subject_id: string | null;
  topic_id?: string | null;
  assignment_id?: string | null;
}

/** The row to insert when the student presses Start. `localDate` is the student's local day. */
export function startInsert(about: StudyTarget, now: number, localDate: string) {
  return {
    ...about,
    date: localDate,
    duration: 0,
    status: "running" as const,
    resumed_at: new Date(now).toISOString(),
  };
}

/** Bank the running stretch and stop the clock. Pausing a paused row changes nothing. */
export function pauseUpdate(row: TimerRow, now: number) {
  if (row.status === "completed" || row.status === "abandoned") throw new Error(`Cannot pause a ${row.status} session`);
  return { status: "paused" as const, duration: elapsedSeconds(row, now), resumed_at: null };
}

/** Start a new running stretch. Only a paused row may resume. */
export function resumeUpdate(row: TimerRow, now: number) {
  if (row.status !== "paused") throw new Error(`Cannot resume a ${row.status} session`);
  return { status: "running" as const, resumed_at: new Date(now).toISOString() };
}

/** Finish the session. Time spent paused is never added. */
export function stopUpdate(row: TimerRow, now: number) {
  if (row.status === "completed" || row.status === "abandoned") throw new Error(`Cannot stop a ${row.status} session`);
  return { status: "completed" as const, duration: elapsedSeconds(row, now), resumed_at: null };
}
