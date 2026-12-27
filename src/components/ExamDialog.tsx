import { z } from "zod";
import { ConfirmDelete } from "@/components/ConfirmDelete";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { SubjectSwatch } from "@/components/SubjectSwatch";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { date, optionalNumber } from "@/lib/formValues";

const schema = z.object({
  title: z.string().trim().min(1, "Give the exam a name").max(200, "Use at most 200 characters"),
  date,
  subjects: z.array(z.string()).min(1, "Choose at least one subject"),
  /** Ids of the topics it covers. None of a subject's topics chosen means all of them. */
  topics: z.array(z.string()),
  /** What it covers in words, by subject, for subjects without topics. */
  notes: z.record(z.string(), z.string()),
  score: optionalNumber(0, 10000),
  max: optionalNumber(0.01, 10000).transform((max) => max ?? 100),
  weight: optionalNumber(0, 100),
});

const without = (list: string[], gone: string[]) => list.filter((item) => !gone.includes(item));

// Adds an exam, or changes or deletes the one given.
export const ExamDialog = ({ exam, onClose }: { exam?: Row<"exams">; onClose: () => void }) => {
  const { rows: [subjects, topics, allLinks, allExamTopics] } = useRows("subjects", "topics", "exam_subjects", "exam_topics");
  const links = allLinks.filter((link) => link.exam_id === exam?.id);
  const examTopics = allExamTopics.filter((link) => link.exam_id === exam?.id);
  const change = useChange();
  const remove = useDelete();
  const form = useForm(schema, {
    title: exam?.title ?? "",
    date: exam?.exam_date ?? "",
    subjects: links.map((link) => link.subject_id),
    topics: examTopics.map((link) => link.topic_id),
    notes: Object.fromEntries(links.map((link) => [link.subject_id, link.topics ?? ""])) as Record<string, string>,
    score: exam?.score?.toString() ?? "",
    max: exam?.max_score.toString() ?? "100",
    weight: exam?.weight?.toString() ?? "",
  });
  const { values, set, errors } = form;
  const offered = subjects.filter((subject) => subject.is_active || values.subjects.includes(subject.id));

  const save = form.submit(async (output) => {
    const saved = await change(async (store) => {
      const row = { title: output.title, exam_date: output.date, score: output.score, max_score: output.max, weight: output.weight };
      const id = exam ? exam.id : (await store.insert("exams", [row]))[0].id;
      if (exam) await store.update("exams", id, row);

      const note = (subject: string) => output.notes[subject]?.trim() || null;
      for (const link of links) {
        if (output.subjects.includes(link.subject_id) && note(link.subject_id) !== link.topics) {
          await store.update("exam_subjects", link.id, { topics: note(link.subject_id) });
        }
      }
      const added = without(output.subjects, links.map((link) => link.subject_id));
      if (added.length > 0) await store.insert("exam_subjects", added.map((subject_id) => ({ exam_id: id, subject_id, topics: note(subject_id) })));
      const dropped = links.filter((link) => !output.subjects.includes(link.subject_id)).map((link) => link.id);
      if (dropped.length > 0) await store.remove("exam_subjects", dropped);

      // Topics of a subject that is no longer part of the exam go with it.
      const chosen = output.topics.filter((topicId) =>
        topics.some((topic) => topic.id === topicId && output.subjects.includes(topic.subject_id)));
      const newTopics = without(chosen, examTopics.map((link) => link.topic_id));
      if (newTopics.length > 0) await store.insert("exam_topics", newTopics.map((topic_id) => ({ exam_id: id, topic_id })));
      const oldTopics = examTopics.filter((link) => !chosen.includes(link.topic_id)).map((link) => link.id);
      if (oldTopics.length > 0) await store.remove("exam_topics", oldTopics);
    }, { done: exam ? "Exam saved" : "Exam added" });
    if (saved) onClose();
  });

  const deleteExam = async () => {
    const deleted = await remove("Exam deleted",
      ["exams", [exam!.id]], ["exam_subjects", links.map((link) => link.id)], ["exam_topics", examTopics.map((link) => link.id)]);
    if (deleted) onClose();
  };

  return (
    <FormDialog
      title={exam ? "Edit exam" : "Add an exam"}
      submitLabel={exam ? "Save changes" : "Add exam"}
      onSubmit={save}
      onClose={onClose}
      extra={exam && (
        <ConfirmDelete title={`Delete ${exam.title}?`} description="Its date, topics and score go with it. You can undo this for a few seconds." onConfirm={deleteExam}>
          <Button type="button" variant="ghost">Delete exam</Button>
        </ConfirmDelete>
      )}
    >
      <TextField label="Exam name" placeholder="Final exam" field={form.field("title")} />
      <TextField label="Date" type="date" field={form.field("date")} />

      <fieldset className="space-y-3" aria-describedby={errors.subjects && "exam-subjects-error"}>
        <legend className="text-sm font-medium">Subjects</legend>
        {offered.length === 0 && <p className="text-sm text-muted-foreground">Add a subject first, on the Subjects page.</p>}
        {offered.map((subject) => {
          const checked = values.subjects.includes(subject.id);
          const own = topics.filter((topic) => topic.subject_id === subject.id).sort((a, b) => a.position - b.position);
          return (
            <div key={subject.id} className="space-y-2">
              <div className="flex items-center gap-2">
                <Checkbox
                  id={`exam-subject-${subject.id}`}
                  checked={checked}
                  aria-invalid={errors.subjects ? true : undefined}
                  onCheckedChange={(on) => set({ subjects: on ? [...values.subjects, subject.id] : without(values.subjects, [subject.id]) })}
                />
                <Label htmlFor={`exam-subject-${subject.id}`} className="flex min-w-0 items-center gap-2">
                  <SubjectSwatch color={subject.color} />{subject.name}
                </Label>
              </div>
              {checked && own.length > 0 && (
                <fieldset className="ml-6 space-y-2">
                  <legend className="mb-1 text-sm text-muted-foreground">Topics in this exam. Leave all empty for everything.</legend>
                  {own.map((topic) => (
                    <div key={topic.id} className="flex items-center gap-2">
                      <Checkbox
                        id={`exam-topic-${topic.id}`}
                        checked={values.topics.includes(topic.id)}
                        onCheckedChange={(on) => set({ topics: on ? [...values.topics, topic.id] : without(values.topics, [topic.id]) })}
                      />
                      <Label htmlFor={`exam-topic-${topic.id}`} className="font-normal">{topic.name}</Label>
                    </div>
                  ))}
                </fieldset>
              )}
              {checked && own.length === 0 && (
                <div className="ml-6">
                  <TextField
                    label="What it covers (optional)"
                    placeholder="Chapters 1 to 5"
                    maxLength={500}
                    field={{ id: `exam-note-${subject.id}`, value: values.notes[subject.id] ?? "", onChange: (note) => set({ notes: { ...values.notes, [subject.id]: note } }) }}
                  />
                </div>
              )}
            </div>
          );
        })}
        {errors.subjects && <p id="exam-subjects-error" role="alert" className="text-sm text-destructive">{errors.subjects}</p>}
      </fieldset>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label="Score" inputMode="decimal" field={form.field("score")} />
        <TextField label="Out of" inputMode="decimal" field={form.field("max")} />
        <TextField label="Weight, %" inputMode="decimal" field={form.field("weight")} />
      </div>
      <p className="text-sm text-muted-foreground">The weight is this exam's share of the subject's grade. The grade calculator needs it.</p>
    </FormDialog>
  );
};
