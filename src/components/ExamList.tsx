import { useState } from "react";
import { format } from "date-fns";
import { Pencil } from "lucide-react";
import { ExamDialog } from "@/components/ExamDialog";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import type { Row } from "@/data/store";
import { daysLeft, type ExamView } from "@/lib/exams";
import { daysUntil, parseLocalDate, todayLocal } from "@/lib/localDate";
import { cn } from "@/lib/utils";

export const ExamList = ({ exams }: { exams: ExamView[] }) => {
  const [editing, setEditing] = useState<Row<"exams"> | null>(null);
  const today = todayLocal();
  return (
    <>
      <ul className="divide-y divide-border rounded-lg bg-card px-4 sm:px-6">
        {exams.map(({ id, title, date, exam, subjects, covers }) => {
          const days = daysUntil(date, today);
          return (
            <li key={id} className="flex items-start gap-3 py-4">
              <div className="min-w-0 flex-1">
                <p className="break-words text-lg font-semibold">{title}</p>
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
                  {format(parseLocalDate(date), "EEE d MMM yyyy")}
                  {subjects.map((subject) => (
                    <span key={subject.id} className="flex items-center gap-1.5"><SubjectSwatch color={subject.color} />{subject.name}</span>
                  ))}
                </p>
                {covers.map((line) => <p key={line} className="mt-1 break-words text-sm text-muted-foreground">{line}</p>)}
              </div>
              <div className="flex shrink-0 items-center gap-1">
                {days >= 0
                  ? <p className={cn("font-semibold", days <= 7 && "text-destructive")}>{daysLeft(days)}</p>
                  : exam.score !== null
                    ? <p className="font-semibold">{exam.score} of {exam.max_score}</p>
                    : <Button variant="outline" size="sm" aria-label={`Add the score of ${title}`} onClick={() => setEditing(exam)}>Add score</Button>}
                <Button variant="ghost" size="icon" aria-label={`Edit ${title}`} onClick={() => setEditing(exam)}><Pencil className="h-4 w-4" /></Button>
              </div>
            </li>
          );
        })}
      </ul>
      {editing && <ExamDialog exam={editing} onClose={() => setEditing(null)} />}
    </>
  );
};
