import { useState } from "react";
import { Plus } from "lucide-react";
import { AssignmentDialog } from "@/components/AssignmentDialog";
import { AssignmentList } from "@/components/AssignmentList";
import { ExamCalendarCard } from "@/components/ExamCalendarCard";
import { ExamDialog } from "@/components/ExamDialog";
import { ExamList } from "@/components/ExamList";
import { GradesTab } from "@/components/GradesTab";
import { PageSkeleton } from "@/components/PageSkeleton";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useRows } from "@/data/hooks";
import { usePageTitle } from "@/hooks/usePageTitle";
import { useSettings } from "@/hooks/useSettings";
import { viewExams } from "@/lib/exams";
import { todayLocal } from "@/lib/localDate";
import { sortTerms } from "@/lib/terms";

const heading = "mb-3 text-xl font-semibold";

// Exams, assignments and the grades that come out of them.
const Exams = () => {
  usePageTitle("Exams");
  const { rows: [exams, links, subjects, examTopics, topics, assignments, terms], loading } =
    useRows("exams", "exam_subjects", "subjects", "exam_topics", "topics", "assignments", "terms");
  // The Grades tab needs the student's scale; waiting here keeps it from showing another one first.
  const { loading: loadingSettings } = useSettings();
  const [term, setTerm] = useState("all");
  const [adding, setAdding] = useState<"exam" | "assignment" | null>(null);

  if (loading || loadingSettings) return <PageSkeleton />;

  const today = todayLocal();
  const inTerm = new Set(subjects.filter((subject) => subject.term_id === term).map((subject) => subject.id));
  const views = viewExams(exams, links, subjects, examTopics, topics)
    .filter((exam) => term === "all" || exam.subjects.some((subject) => inTerm.has(subject.id)));
  const upcoming = views.filter((exam) => exam.date >= today);
  const past = views.filter((exam) => exam.date < today).reverse();
  const work = assignments.filter((assignment) => term === "all" || inTerm.has(assignment.subject_id ?? ""))
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const open = work.filter((assignment) => !assignment.done_at);
  const done = work.filter((assignment) => assignment.done_at).reverse();

  return (
    <div className="page">
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <h1 className="text-3xl font-bold">Exams</h1>
        <div className="flex flex-wrap gap-2">
          {terms.length > 1 && (
            <Select value={term} onValueChange={setTerm}>
              <SelectTrigger aria-label="Term" className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All terms</SelectItem>
                {sortTerms(terms).map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setAdding("exam")}><Plus className="mr-2 h-4 w-4" />Add exam</Button>
          <Button variant="outline" onClick={() => setAdding("assignment")}><Plus className="mr-2 h-4 w-4" />Add assignment</Button>
        </div>
      </div>

      <Tabs defaultValue="exams">
        <TabsList className="mb-4 grid h-auto w-full grid-cols-3 sm:w-auto sm:max-w-md">
          <TabsTrigger value="exams">Exams</TabsTrigger>
          <TabsTrigger value="assignments">Assignments</TabsTrigger>
          <TabsTrigger value="grades">Grades</TabsTrigger>
        </TabsList>

        <TabsContent value="exams" className="space-y-8">
          {views.length === 0 && (
            <div className="rounded-lg bg-card p-6">
              <h2 className="mb-1 text-xl font-semibold">No exams yet</h2>
              <p className="text-muted-foreground">Add an exam with its date, and your study time is planned backwards from it.</p>
            </div>
          )}
          {upcoming.length > 0 && <ExamCalendarCard exams={upcoming} />}
          {upcoming.length > 0 && <section><h2 className={heading}>Ahead</h2><ExamList exams={upcoming} /></section>}
          {past.length > 0 && <section><h2 className={heading}>Past</h2><ExamList exams={past} /></section>}
        </TabsContent>

        <TabsContent value="assignments" className="space-y-8">
          <section className="rounded-lg bg-card p-4 sm:p-6">
            <h2 className={heading}>To do</h2>
            {open.length === 0 ? <p className="text-muted-foreground">Nothing to hand in.</p> : <AssignmentList assignments={open} />}
          </section>
          {done.length > 0 && <section className="rounded-lg bg-card p-4 sm:p-6"><h2 className={heading}>Done</h2><AssignmentList assignments={done} /></section>}
        </TabsContent>

        <TabsContent value="grades"><GradesTab exams={views} /></TabsContent>
      </Tabs>

      {adding === "exam" && <ExamDialog onClose={() => setAdding(null)} />}
      {adding === "assignment" && <AssignmentDialog onClose={() => setAdding(null)} />}
    </div>
  );
};

export default Exams;
