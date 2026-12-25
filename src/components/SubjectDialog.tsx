import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { SubjectColorPicker } from "@/components/SubjectColorPicker";
import { TermField } from "@/components/TermField";
import { Label } from "@/components/ui/label";
import { useById, useChange, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { randomSubjectColor } from "@/lib/subjectColors";
import { termId } from "@/lib/terms";

const schema = z.object({
  name: z.string().trim().min(1, "Give the subject a name").max(100, "Use at most 100 characters"),
  term: z.string(),
  teacher: z.string().trim().max(100, "Use at most 100 characters"),
  location: z.string().trim().max(100, "Use at most 100 characters"),
  // Only asked when adding. After that the exam is its own thing, changed on the Exams page.
  examDate: z.string(),
  color: z.string(),
});

// Adds a subject, or changes the one given.
export const SubjectDialog = ({ subject, onClose }: { subject?: Row<"subjects">; onClose: () => void }) => {
  const { rows: [terms] } = useRows("terms");
  const term = useById(terms).get(subject?.term_id ?? "");
  const change = useChange();
  const form = useForm(schema, {
    name: subject?.name ?? "",
    term: term?.name ?? "",
    teacher: subject?.teacher ?? "",
    location: subject?.location ?? "",
    examDate: "",
    color: subject?.color ?? randomSubjectColor(),
  });

  const save = form.submit(async ({ name, term: termName, teacher, location, examDate, color }) => {
    const saved = await change(async (store) => {
      const values = { name, teacher: teacher || null, location: location || null, color, term_id: await termId(store, termName) };
      if (subject) return store.update("subjects", subject.id, values);
      const [added] = await store.insert("subjects", [values]);
      if (examDate) {
        const [exam] = await store.insert("exams", [{ title: `${name} exam`, exam_date: examDate }]);
        await store.insert("exam_subjects", [{ exam_id: exam.id, subject_id: added.id }]);
      }
    }, { done: subject ? "Subject saved" : "Subject added" });
    if (saved) onClose();
  });

  return (
    <FormDialog title={subject ? "Edit subject" : "Add a subject"} submitLabel={subject ? "Save changes" : "Add subject"} onSubmit={save} onClose={onClose}>
      <TextField label="Subject name" placeholder="Mathematics" field={form.field("name")} />
      <TermField field={form.field("term")} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <TextField label="Teacher (optional)" field={form.field("teacher")} />
        <TextField label="Room (optional)" field={form.field("location")} />
      </div>
      {!subject && <TextField label="Exam date (optional)" type="date" field={form.field("examDate")} />}
      <div className="space-y-2">
        <Label>Colour</Label>
        <SubjectColorPicker label="Subject colour" value={form.values.color} onChange={(color) => form.set({ color })} />
      </div>
    </FormDialog>
  );
};
