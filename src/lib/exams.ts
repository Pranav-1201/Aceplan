import type { Row } from "@/data/store";

/** An exam with the subjects it covers, as the lists and the calendar show it. */
export interface ExamView {
  id: string;
  title: string;
  date: string;
  exam: Row<"exams">;
  subjects: Row<"subjects">[];
  /** "Subject: what it covers" for every subject that says so. */
  covers: string[];
}

/** Puts exams together with their subjects and topics, earliest first. */
export function viewExams(
  exams: Row<"exams">[], links: Row<"exam_subjects">[], subjects: Row<"subjects">[],
  examTopics: Row<"exam_topics">[], topics: Row<"topics">[],
): ExamView[] {
  return exams.map((exam) => {
    const chosen = new Set(examTopics.filter((link) => link.exam_id === exam.id).map((link) => link.topic_id));
    const found = links.filter((link) => link.exam_id === exam.id).flatMap((link) => {
      const subject = subjects.find(({ id }) => id === link.subject_id);
      if (!subject) return [];
      const names = topics.filter((topic) => topic.subject_id === subject.id && chosen.has(topic.id)).map((topic) => topic.name);
      return [{ subject, covers: names.length > 0 ? names.join(", ") : link.topics?.trim() }];
    });
    return {
      id: exam.id, title: exam.title, date: exam.exam_date, exam,
      subjects: found.map(({ subject }) => subject),
      covers: found.filter(({ covers }) => covers).map(({ subject, covers }) => `${subject.name}: ${covers}`),
    };
  }).sort((a, b) => a.date.localeCompare(b.date) || a.title.localeCompare(b.title));
}

/** "Today", "Tomorrow", "12 days". */
export const daysLeft = (days: number): string => (days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days`);
