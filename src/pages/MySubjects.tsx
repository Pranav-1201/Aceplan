import { useState } from "react";
import { Archive, ArchiveRestore, GraduationCap, MapPin, Pencil, Plus, Trash2 } from "lucide-react";
import { Link } from "react-router-dom";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SubjectDialog } from "@/components/SubjectDialog";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { usePageTitle } from "@/hooks/usePageTitle";
import { sortTerms } from "@/lib/terms";

type Subject = Row<"subjects">;

const SubjectCard = ({ subject, topics, onEdit }: { subject: Subject; topics: number; onEdit: () => void }) => {
  const change = useChange();
  return (
    <Card className="relative flex flex-col justify-between gap-3 p-4 hover:border-primary">
      <div className="min-w-0">
        <h3 className="flex items-center gap-2 text-lg font-semibold">
          <SubjectSwatch color={subject.color} />
          {/* Covers the whole card; the buttons below sit above it. */}
          <Link to={`/subject/${subject.id}`} className="min-w-0 break-words rounded-sm after:absolute after:inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {subject.name}
          </Link>
        </h3>
        <div className="mt-1 space-y-1 text-sm text-muted-foreground">
          <p>{topics === 0 ? "No topics yet" : `${topics} ${topics === 1 ? "topic" : "topics"}`}</p>
          {subject.teacher && <p className="flex items-center gap-2"><GraduationCap aria-hidden="true" className="h-4 w-4 shrink-0" />{subject.teacher}</p>}
          {subject.location && <p className="flex items-center gap-2"><MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />{subject.location}</p>}
        </div>
      </div>
      <div className="relative z-10 -ml-2 flex gap-1 self-start">
        <Button variant="ghost" size="icon" aria-label={`Edit ${subject.name}`} onClick={onEdit}><Pencil className="h-4 w-4" /></Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={`${subject.is_active ? "Archive" : "Restore"} ${subject.name}`}
          onClick={() => change(
            (store) => store.update("subjects", subject.id, { is_active: !subject.is_active }),
            { done: subject.is_active ? "Subject archived" : "Subject restored" },
          )}
        >
          {subject.is_active ? <Archive className="h-4 w-4" /> : <ArchiveRestore className="h-4 w-4" />}
        </Button>
        <ConfirmDelete
          title={`Delete ${subject.name}?`}
          description="Its topics, assignments, classes and materials are deleted with it, and this cannot be undone. To keep them, archive the subject instead."
          onConfirm={() => change((store) => store.remove("subjects", [subject.id]), { done: "Subject deleted" })}
        >
          <Button variant="ghost" size="icon" aria-label={`Delete ${subject.name}`}><Trash2 className="h-4 w-4" /></Button>
        </ConfirmDelete>
      </div>
    </Card>
  );
};

// Every subject, grouped by term. Archived ones are out of the plan and the timer, but keep their data.
const MySubjects = () => {
  usePageTitle("Subjects");
  const { rows: [subjects, terms, topics], loading } = useRows("subjects", "terms", "topics");
  const [term, setTerm] = useState("all");
  const [dialog, setDialog] = useState<"add" | Subject | null>(null);

  if (loading) return <PageSkeleton />;

  const ordered = sortTerms(terms);
  const groups = [...ordered].reverse().map(({ id, name }) => ({ id, name }));
  const byTerm = [...groups, { id: null, name: "No term" }]
    .map((group) => ({ ...group, subjects: subjects.filter((subject) => subject.term_id === group.id && subject.is_active) }))
    .filter((group) => group.subjects.length > 0 && (term === "all" || group.id === term));
  const archived = subjects.filter((subject) => !subject.is_active && (term === "all" || subject.term_id === term));
  const cards = (list: Subject[]) => (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {list.map((subject) => (
        <SubjectCard key={subject.id} subject={subject} topics={topics.filter((topic) => topic.subject_id === subject.id).length} onEdit={() => setDialog(subject)} />
      ))}
    </div>
  );

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <h1 className="text-3xl font-bold">Subjects</h1>
        <div className="flex flex-wrap gap-2">
          {terms.length > 1 && (
            <Select value={term} onValueChange={setTerm}>
              <SelectTrigger aria-label="Term" className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All terms</SelectItem>
                {ordered.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setDialog("add")}><Plus className="mr-2 h-4 w-4" />Add subject</Button>
        </div>
      </div>

      {subjects.length === 0 && (
        <div className="rounded-lg bg-card p-6">
          <h2 className="mb-1 text-xl font-semibold">No subjects yet</h2>
          <p className="text-muted-foreground">Add the subjects you take this term. Exams, classes and study time all belong to one.</p>
        </div>
      )}
      <div className="space-y-8">
        {byTerm.map((group) => (
          <section key={group.id ?? "none"} aria-label={group.name}>
            {terms.length > 0 && <h2 className="mb-3 text-xl font-semibold">{group.name}</h2>}
            {cards(group.subjects)}
          </section>
        ))}
        {archived.length > 0 && (
          <details>
            <summary className="mb-3 cursor-pointer rounded-sm text-xl font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              Archived ({archived.length})
            </summary>
            {cards(archived)}
          </details>
        )}
      </div>

      {dialog && <SubjectDialog subject={dialog === "add" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </div>
  );
};

export default MySubjects;
