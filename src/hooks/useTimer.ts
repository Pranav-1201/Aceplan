import { useMemo, useState } from "react";
import { toast } from "sonner";
import { useChange, useRows } from "@/data/hooks";
import type { Row, Store } from "@/data/store";
import { todayLocal } from "@/lib/localDate";
import { pauseUpdate, resumeUpdate, roomInDay, startInsert, stopUpdate, type SessionStatus, type StudyTarget, type TimerRow } from "@/lib/studyTimer";

// The study timer, for every screen that shows or starts it. The open (running or paused)
// `study_sessions` row is the whole state; the database allows one per student (migration
// 20261118000000), so a reload, a second tab or a crash all find the same session. The arithmetic is in
// src/lib/studyTimer.ts.

export type OpenSession = Row<"study_sessions"> & TimerRow;

// Postgres error code for a row that breaks a unique index: another tab has already started one.
const alreadyOpen = (error: unknown) =>
  (error as { code?: string }).code === "23505" ? "A study session is already open; showing it" : null;

export const clockTime = (seconds: number) =>
  [seconds / 3600, (seconds % 3600) / 60, seconds % 60].map((part) => String(Math.floor(part)).padStart(2, "0")).join(":");

export function useTimer() {
  const { rows: [sessions], loading } = useRows("study_sessions");
  const change = useChange();
  const [busy, setBusy] = useState(false);
  const session = useMemo(() => {
    const open = sessions.find((row) => row.status === "running" || row.status === "paused");
    return open ? { ...open, status: open.status as SessionStatus } : null;
  }, [sessions]);

  // One action at a time, so a double click cannot send it twice.
  const run = async (work: (store: Store) => Promise<unknown>, failed: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      return await change(work, { failed, explain: alreadyOpen });
    } finally {
      setBusy(false);
    }
  };

  // A timer that ran for longer than its day has room for is cut, and not refused by the database.
  const fit = <U extends { duration: number }>(update: U): U => ({ ...update, duration: Math.min(update.duration, roomInDay(session!, sessions)) });

  return {
    session,
    sessions,
    busy: busy || loading,
    start: (about: StudyTarget) =>
      run((store) => store.insert("study_sessions", [startInsert(about, Date.now(), todayLocal())]), "Could not start the timer"),
    /** At a moment in the past when focus mode notices late that a block is over. */
    pause: (at = Date.now()) => run((store) => store.update("study_sessions", session!.id, fit(pauseUpdate(session!, at))), "Could not pause the timer"),
    resume: () => run((store) => store.update("study_sessions", session!.id, resumeUpdate(session!, Date.now())), "Could not resume the timer"),
    /** Finishes the session, whether it is running or paused. */
    save: async (name: string) => {
      const full = stopUpdate(session!, Date.now());
      const final = fit(full);
      const empty = final.duration <= 0;
      const saved = await run(
        (store) => empty ? store.remove("study_sessions", [session!.id]) : store.update("study_sessions", session!.id, final),
        "Could not save the session",
      );
      if (saved && empty) toast.info("No time recorded to save");
      else if (saved) toast.success(`${name} session saved: ${clockTime(final.duration)}`);
      if (saved && final.duration < full.duration) toast.info("The session was shortened: a day has only 24 hours");
    },
  };
}
