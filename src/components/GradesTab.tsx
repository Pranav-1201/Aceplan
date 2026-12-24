import { lazy, Suspense } from "react";
import { format } from "date-fns";
import { SubjectGrades } from "@/components/SubjectGrades";
import { TermGrades } from "@/components/TermGrades";
import { useRows } from "@/data/hooks";
import { useSettings } from "@/hooks/useSettings";
import type { ExamView } from "@/lib/exams";
import { overall, SCALES } from "@/lib/grades";
import { parseLocalDate } from "@/lib/localDate";
import { sortTerms } from "@/lib/terms";

// The chart library is large, so it loads only when there is something to draw.
const ExamCharts = lazy(() => import("@/components/ExamCharts"));

const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export const GradesTab = ({ exams }: { exams: ExamView[] }) => {
  const { rows: [allTerms] } = useRows("terms");
  const { settings: { scale } } = useSettings();
  const terms = sortTerms(allTerms);

  // Percent, so that an exam out of 30 can be compared with one out of 100.
  const scored = exams.filter(({ exam }) => exam.score !== null)
    .map((view) => ({ ...view, percent: Math.round((view.exam.score! / view.exam.max_score) * 1000) / 10 }));
  const scoreTrend = scored.map(({ title, date, percent }) => ({ title, date: format(parseLocalDate(date), "d MMM"), score: percent }));
  const subjects = [...new Map(scored.flatMap((view) => view.subjects).map((subject) => [subject.id, subject])).values()];
  const subjectStats = subjects.map(({ id, name, color }) => ({
    name, color: color ?? "", average: Math.round(average(scored.filter((view) => view.subjects.some((subject) => subject.id === id)).map((view) => view.percent)) * 10) / 10,
  }));
  const gpaTrend = terms.flatMap((term, i) =>
    term.gpa === null ? [] : [{ term: term.name, gpa: term.gpa, overall: Math.round(overall(terms.slice(0, i + 1))! * 100) / 100 }]);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[repeat(2,minmax(0,1fr))]">
        <SubjectGrades />
        <TermGrades />
      </div>
      {(gpaTrend.length > 1 || subjectStats.length > 0) && (
        <Suspense fallback={null}><ExamCharts {...{ gpaTrend, subjectStats, scoreTrend, max: SCALES[scale].max }} /></Suspense>
      )}
    </div>
  );
};
