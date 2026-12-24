import { useMemo } from "react";
import { useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import type { Scale } from "@/lib/grades";

export interface Settings {
  scale: Scale;
  /** The day a week begins with, 0 for Sunday. */
  weekStart: number;
  clock: "12" | "24";
  /** Minutes free for study on each weekday, Sunday first. */
  studyMinutes: number[];
  weeklyGoal: number | null;
  /** In percent. Null while the student does not track attendance. */
  attendanceMinimum: number | null;
}

export const settingsOf = (profile: Row<"profiles"> | undefined): Settings => ({
  scale: (profile?.grading_scale as Scale) ?? "ten",
  weekStart: profile?.week_start ?? 1,
  clock: (profile?.time_format as Settings["clock"]) ?? "12",
  studyMinutes: profile?.study_minutes ?? Array(7).fill(120),
  weeklyGoal: profile?.weekly_goal_minutes ?? null,
  attendanceMinimum: profile?.attendance_minimum ?? null,
});

/** The student's profile row and what they chose in it. The database gives every new account a row. */
export function useSettings() {
  const { rows: [profiles], loading } = useRows("profiles");
  const profile = profiles[0];
  return { profile, settings: useMemo(() => settingsOf(profile), [profile]), loading };
}
