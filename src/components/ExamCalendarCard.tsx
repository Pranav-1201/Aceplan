import { ExamCalendar } from "@/components/ExamCalendar";
import { useRows } from "@/data/hooks";
import type { ExamView } from "@/lib/exams";

// The exam calendar for the signed-in student, with the time already studied.
export const ExamCalendarCard = ({ exams }: { exams: ExamView[] }) => {
  const { rows: [sessions] } = useRows("study_sessions");
  return (
    <section aria-labelledby="exam-calendar" className="rounded-lg bg-card p-4 sm:p-6">
      <h2 id="exam-calendar" className="mb-5 text-xl font-semibold">Exam calendar</h2>
      <ExamCalendar exams={exams} study={sessions.filter((session) => session.status === "completed")} />
    </section>
  );
};
