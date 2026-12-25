import { useState } from "react";
import { format } from "date-fns";
import { Pencil } from "lucide-react";
import { AssignmentDialog } from "@/components/AssignmentDialog";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useById, useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { daysUntil, parseLocalDate, todayLocal } from "@/lib/localDate";
import { cn } from "@/lib/utils";

const due = (assignment: Row<"assignments">, today: string) => {
  const days = daysUntil(assignment.due_date, today);
  if (days < 0) return `Was due ${format(parseLocalDate(assignment.due_date), "d MMM")}`;
  return days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due ${format(parseLocalDate(assignment.due_date), "d MMM")}`;
};

// Assignments with a box to tick them off. Used on the home screen and on the Exams page.
export const AssignmentList = ({ assignments }: { assignments: Row<"assignments">[] }) => {
  const { rows: [subjects] } = useRows("subjects");
  const subjectOf = useById(subjects);
  const change = useChange();
  const [editing, setEditing] = useState<Row<"assignments"> | null>(null);
  const today = todayLocal();
  return (
    <>
      <ul className="divide-y divide-border">
        {assignments.map((assignment) => {
          const subject = subjectOf.get(assignment.subject_id ?? "");
          const late = !assignment.done_at && assignment.due_date < today;
          return (
            <li key={assignment.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <Checkbox
                aria-label={`${assignment.title} is done`}
                checked={!!assignment.done_at}
                onCheckedChange={(done) =>
                  change((store) => store.update("assignments", assignment.id, { done_at: done ? new Date().toISOString() : null }))}
              />
              <div className="min-w-0 flex-1">
                <p className={cn("break-words font-medium", assignment.done_at && "text-muted-foreground line-through")}>{assignment.title}</p>
                <p className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                  {subject && <span className="flex items-center gap-1.5"><SubjectSwatch color={subject.color} />{subject.name}</span>}
                  <span className={cn(late && "font-medium text-destructive")}>{due(assignment, today)}</span>
                  {assignment.score !== null && <span>{assignment.score} of {assignment.max_score}</span>}
                </p>
              </div>
              <Button variant="ghost" size="icon" aria-label={`Edit ${assignment.title}`} onClick={() => setEditing(assignment)}>
                <Pencil className="h-4 w-4" />
              </Button>
            </li>
          );
        })}
      </ul>
      {editing && <AssignmentDialog assignment={editing} onClose={() => setEditing(null)} />}
    </>
  );
};
