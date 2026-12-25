import { SUBJECT_COLORS } from "@/lib/subjectColors";
import { ExamCalendar } from "@/components/ExamCalendar";
import { addDays, todayLocal } from "@/lib/localDate";

// The exam calendar with invented subjects, for visitors who have no exams here yet. It is the real
// component, so the public pages always show what the product looks like now.
const SUBJECTS = [
  { id: "1", name: "Linear Algebra", color: SUBJECT_COLORS[0].value, exam: "Mid-term", inDays: 6, minutes: [0, 40, 60, 0, 45, 90, 30, 0, 75, 60, 90, 45, 100, 50] },
  { id: "2", name: "Operating Systems", color: SUBJECT_COLORS[2].value, exam: "Mid-term", inDays: 13, minutes: [30, 0, 45, 60, 0, 30, 0, 50, 45, 0, 60, 30, 0, 40] },
  { id: "3", name: "Economics", color: SUBJECT_COLORS[1].value, exam: "Quiz", inDays: 20, minutes: [0, 0, 30, 0, 25, 0, 40, 0, 0, 30, 0, 35, 0, 0] },
];

export const SampleExamCalendar = () => {
  const today = todayLocal();
  return (
    <ExamCalendar
      exams={SUBJECTS.map(({ id, name, color, exam, inDays }) => ({ id, title: exam, date: addDays(today, inDays), subjects: [{ id, name, color }] }))}
      study={SUBJECTS.flatMap(({ id, minutes }) => minutes.map((m, i) => ({ subject_id: id, date: addDays(today, i - 13), duration: m * 60 })))}
    />
  );
};
