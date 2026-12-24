import { useMemo } from "react";
import { useRows } from "@/data/hooks";
import { useSettings } from "@/hooks/useSettings";
import { todayLocal } from "@/lib/localDate";
import { makePlan, progress, type Block } from "@/lib/planner";

export interface PlannedBlock extends Block {
  /** Minutes of it already studied today. */
  done: number;
}

/** The study plan from today on, worked out from the student's data (src/lib/planner.ts). */
export function usePlan() {
  const { rows: [subjects, exams, exam_subjects, exam_topics, topics, assignments, allSessions], loading } =
    useRows("subjects", "exams", "exam_subjects", "exam_topics", "topics", "assignments", "study_sessions");
  const { settings, loading: loadingSettings } = useSettings();
  const today = todayLocal();

  const result = useMemo(() => {
    const sessions = allSessions.filter((session) => session.status === "completed");
    const plan = makePlan({
      today, subjects, exams, exam_subjects, exam_topics, topics, assignments, sessions, studyMinutes: settings.studyMinutes,
    });
    const blocks = plan.days[0]?.blocks ?? [];
    const done = progress(blocks, sessions.filter((session) => session.date === today));
    return { plan, blocks: blocks.map((block, i): PlannedBlock => ({ ...block, done: done[i] })) };
  }, [today, subjects, exams, exam_subjects, exam_topics, topics, assignments, allSessions, settings]);

  return { ...result, today, loading: loading || loadingSettings };
}
