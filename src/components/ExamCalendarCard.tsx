import { useQuery } from "@tanstack/react-query";
import { ExamCalendar } from "@/components/ExamCalendar";
import { supabase } from "@/integrations/supabase/client";
import { DAYS_BACK } from "@/lib/examCalendar";
import { addDays, todayLocal } from "@/lib/localDate";

interface ExamCalendarCardProps {
  exams: {
    id: string;
    title: string;
    exam_date: string;
    exam_subjects: { subjects: { id: string; name: string; color: string | null } | null }[];
  }[];
}

// The exam calendar for the signed-in student, with the study time of the last two weeks. If that time
// cannot be loaded the exams are still shown, because the dates matter more.
export const ExamCalendarCard = ({ exams }: ExamCalendarCardProps) => {
  const since = addDays(todayLocal(), -DAYS_BACK);
  const { data: study = [] } = useQuery({
    queryKey: ["study-days", since],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_sessions")
        .select("subject_id, date, duration")
        .eq("status", "completed")
        .gte("date", since);
      if (error) throw error;
      return data;
    },
  });

  return (
    <section aria-labelledby="exam-calendar" className="mb-8 rounded-lg bg-card p-4 sm:p-6">
      <h2 id="exam-calendar" className="mb-5 text-xl font-semibold">Exam calendar</h2>
      <ExamCalendar
        exams={exams.map(({ id, title, exam_date, exam_subjects }) => ({
          id,
          title,
          date: exam_date,
          subjects: exam_subjects.flatMap(({ subjects }) => subjects ?? []),
        }))}
        study={study}
      />
    </section>
  );
};
