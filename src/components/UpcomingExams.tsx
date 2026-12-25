import { format } from "date-fns";
import { Link } from "react-router-dom";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useRows } from "@/data/hooks";
import { daysLeft, viewExams } from "@/lib/exams";
import { daysUntil, parseLocalDate, todayLocal } from "@/lib/localDate";
import { cn } from "@/lib/utils";

const SHOWN = 5;

// The days left to each exam, on the home screen.
const UpcomingExams = () => {
  const { rows: [exams, links, subjects, examTopics, topics] } = useRows("exams", "exam_subjects", "subjects", "exam_topics", "topics");
  const today = todayLocal();
  const upcoming = viewExams(exams, links, subjects, examTopics, topics).filter((exam) => exam.date >= today);
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="text-xl">Exams ahead</CardTitle></CardHeader>
      <CardContent>
        {upcoming.length === 0 && <p className="text-muted-foreground">No exams ahead.</p>}
        <ol className="space-y-3">
          {upcoming.slice(0, SHOWN).map(({ id, title, date, subjects }) => {
            const days = daysUntil(date, today);
            return (
              <li key={id} className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-medium">{title}</p>
                  <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                    {format(parseLocalDate(date), "EEE d MMM")}
                    {subjects.map((subject) => (
                      <span key={subject.id} className="flex items-center gap-1.5"><SubjectSwatch color={subject.color} />{subject.name}</span>
                    ))}
                  </p>
                </div>
                <p className={cn("shrink-0 font-semibold", days <= 7 && "text-destructive")}>{daysLeft(days)}</p>
              </li>
            );
          })}
        </ol>
        <Link to="/exams" className="mt-4 inline-block rounded-sm text-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          {upcoming.length > SHOWN ? `All ${upcoming.length} exams` : "All exams"}
        </Link>
      </CardContent>
    </Card>
  );
};

export default UpcomingExams;
