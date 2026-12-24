import type { Row } from "@/data/store";
import { parseLocalDate } from "@/lib/localDate";
import { format } from "date-fns";

// Search over everything the student has entered (roadmap F22). It runs in the browser over lists that are
// loaded anyway, so it needs no server and works for a guest too.

export interface Searchable {
  subjects: Pick<Row<"subjects">, "id" | "name" | "teacher">[];
  topics: Pick<Row<"topics">, "id" | "name" | "subject_id">[];
  exams: Pick<Row<"exams">, "id" | "title" | "exam_date">[];
  assignments: Pick<Row<"assignments">, "id" | "title" | "due_date">[];
  materials: Pick<Row<"study_materials">, "id" | "title" | "content" | "folder" | "subject_id">[];
  notes: Pick<Row<"ai_notes">, "id" | "title">[];
}

export interface Hit { id: string; label: string; detail: string; to: string }

// "é" is found by "e". Only accents are taken off: other combining marks, as in Hindi, change the word.
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase();

const MOST = 20;

/** What fits every word of the query. Titles that begin with it come first, matches in the text of a material last. */
export function search(query: string, data: Searchable): Hit[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const subjectName = (id: string) => data.subjects.find((subject) => subject.id === id)?.name ?? "";
  const day = (date: string) => format(parseLocalDate(date), "d MMM yyyy");
  const all: (Hit & { text?: string | null })[] = [
    ...data.subjects.map(({ id, name, teacher }) => ({ id, label: name, detail: teacher ? `Subject, ${teacher}` : "Subject", to: `/subject/${id}` })),
    ...data.topics.map(({ id, name, subject_id }) => ({ id, label: name, detail: `Topic in ${subjectName(subject_id)}`, to: `/subject/${subject_id}` })),
    ...data.exams.map(({ id, title, exam_date }) => ({ id, label: title, detail: `Exam, ${day(exam_date)}`, to: "/exams" })),
    ...data.assignments.map(({ id, title, due_date }) => ({ id, label: title, detail: `Assignment, due ${day(due_date)}`, to: "/exams" })),
    ...data.materials.map(({ id, title, content, folder, subject_id }) => ({
      id, label: title, detail: `Material in ${subjectName(subject_id)}${folder ? `, ${folder}` : ""}`, to: `/subject/${subject_id}`, text: content,
    })),
    ...data.notes.map(({ id, title }) => ({ id, label: title, detail: "Note", to: "/ai-notes" })),
  ];
  const rank = ({ label, detail, text }: (typeof all)[number]) => {
    const name = plain(label);
    if (words.every((word) => name.includes(word))) return name.startsWith(words[0]) ? 0 : name.includes(` ${words[0]}`) ? 1 : 2;
    const rest = `${name} ${plain(detail)}`;
    if (words.every((word) => rest.includes(word))) return 3;
    return text && words.every((word) => rest.includes(word) || plain(text).includes(word)) ? 4 : null;
  };
  return all.map((hit) => ({ hit, rank: rank(hit) }))
    .filter((found): found is { hit: (typeof all)[number]; rank: number } => found.rank !== null)
    .sort((a, b) => a.rank - b.rank)
    .slice(0, MOST)
    .map(({ hit: { id, label, detail, to } }) => ({ id, label, detail, to }));
}
