import { SUBJECT_COLORS } from "@/lib/subjectColors";
import { addDays } from "@/lib/localDate";
import { makePlan, type Confidence } from "@/lib/planner";

// An invented semester for the public pages. It goes through the real planner and the real calendar, so
// visitors see what the app does and not a drawing of it.
const SUBJECTS: { id: string; name: string; color: string; exam: string; inDays: number; minutes: number[]; topics: [string, Confidence, number][] }[] = [
  {
    id: "1", name: "Linear Algebra", color: SUBJECT_COLORS[0].value, exam: "Mid-term", inDays: 6,
    minutes: [0, 40, 60, 0, 45, 90, 30, 0, 75, 60, 90, 45, 100, 0],
    topics: [["Eigenvalues", "new", 150], ["Vector spaces", "shaky", 120], ["Matrices", "solid", 120]],
  },
  {
    id: "2", name: "Operating Systems", color: SUBJECT_COLORS[2].value, exam: "Mid-term", inDays: 13,
    minutes: [30, 0, 45, 60, 0, 30, 0, 50, 45, 0, 60, 30, 0, 0],
    topics: [["Scheduling", "new", 180], ["Memory", "new", 180], ["File systems", "shaky", 120]],
  },
  {
    id: "3", name: "Economics", color: SUBJECT_COLORS[1].value, exam: "Quiz", inDays: 20,
    minutes: [0, 0, 30, 0, 25, 0, 40, 0, 0, 30, 0, 35, 0, 0],
    topics: [["Inflation", "new", 120], ["Markets", "shaky", 90]],
  },
];

export const sampleSemester = (today: string) => ({
  exams: SUBJECTS.map(({ id, name, color, exam, inDays }) => ({ id, title: exam, date: addDays(today, inDays), subjects: [{ id, name, color }] })),
  study: SUBJECTS.flatMap(({ id, minutes }) => minutes.map((m, i) => ({ subject_id: id, date: addDays(today, i - 13), duration: m * 60 }))),
});

/** The plan for the invented semester with this many hours free on every day. */
export function samplePlan(today: string, hours: number) {
  const { exams } = sampleSemester(today);
  return makePlan({
    today,
    subjects: SUBJECTS.map(({ id, name }) => ({ id, name, estimated_minutes: null, is_active: true })),
    exams: exams.map(({ id, title, date }) => ({ id, title, exam_date: date })),
    exam_subjects: SUBJECTS.map(({ id }) => ({ exam_id: id, subject_id: id })),
    exam_topics: [],
    topics: SUBJECTS.flatMap(({ id, topics }) =>
      topics.map(([name, confidence, estimated_minutes], position) => ({ id: `${id}-${position}`, subject_id: id, name, confidence, estimated_minutes, position }))),
    assignments: [],
    sessions: [],
    studyMinutes: Array(7).fill(hours * 60),
  });
}
