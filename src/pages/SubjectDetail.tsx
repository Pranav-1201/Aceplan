import { format } from "date-fns";
import { Link, useParams } from "react-router-dom";
import { Materials } from "@/components/Materials";
import { PageSkeleton } from "@/components/PageSkeleton";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { TopicList } from "@/components/TopicList";
import { Button } from "@/components/ui/button";
import { useRows } from "@/data/hooks";
import { usePageTitle } from "@/hooks/usePageTitle";
import { parseLocalDate, todayLocal } from "@/lib/localDate";

// One subject: its next exam, its topics and its materials.
const SubjectDetail = () => {
  const { id } = useParams();
  const { rows: [subjects, exams, links], loading } = useRows("subjects", "exams", "exam_subjects");
  const subject = subjects.find((candidate) => candidate.id === id);
  usePageTitle(subject?.name);

  if (loading) return <PageSkeleton />;
  if (!subject) {
    return (
      <div className="page">
        <h1 className="mb-2 text-3xl font-bold">This subject is not here</h1>
        <p className="mb-6 text-muted-foreground">It may have been deleted.</p>
        <Button asChild><Link to="/my-subjects">All subjects</Link></Button>
      </div>
    );
  }

  const today = todayLocal();
  const next = exams.filter((exam) => exam.exam_date >= today && links.some((link) => link.exam_id === exam.id && link.subject_id === subject.id))
    .sort((a, b) => a.exam_date.localeCompare(b.exam_date))[0];

  return (
    <div className="page">
      <h1 className="flex items-center gap-3 break-words text-3xl font-bold"><SubjectSwatch color={subject.color} className="h-5 w-5" />{subject.name}</h1>
      <p className="mb-6 text-muted-foreground">{next ? `${next.title} on ${format(parseLocalDate(next.exam_date), "d MMMM")}` : "No exam ahead."}</p>
      <div className="space-y-8">
        <TopicList subject={subject} />
        <Materials subjectId={subject.id} />
      </div>
    </div>
  );
};

export default SubjectDetail;
