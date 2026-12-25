import { useState } from "react";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { ConfidencePicker } from "@/components/ConfidencePicker";
import { TextAreaField, TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { asHours, hours } from "@/lib/formValues";
import { DEFAULT_SUBJECT_MINUTES } from "@/lib/planner";
import { formatStudyTime } from "@/lib/studyStats";

const lines = (text: string) => text.split("\n").map((name) => name.trim()).filter(Boolean);

const addSchema = z.object({
  names: z.string()
    .refine((text) => lines(text).length > 0, "Write at least one topic")
    .refine((text) => lines(text).every((name) => name.length <= 200), "Use at most 200 characters for each topic"),
  time: hours(1000),
});
const editSchema = z.object({ name: z.string().trim().min(1, "Give the topic a name").max(200, "Use at most 200 characters"), time: hours(1000) });
const estimateSchema = z.object({ time: hours(1000) });

const AddTopics = ({ subjectId, position, onClose }: { subjectId: string; position: number; onClose: () => void }) => {
  const change = useChange();
  const form = useForm(addSchema, { names: "", time: "2" });
  const save = form.submit(async ({ names, time }) => {
    const topics = lines(names).map((name, i) => ({ subject_id: subjectId, name, estimated_minutes: time, position: position + i }));
    if (await change((store) => store.insert("topics", topics), { done: topics.length === 1 ? "Topic added" : `${topics.length} topics added` })) onClose();
  });
  return (
    <FormDialog title="Add topics" description="Paste them from your syllabus, one on each line." submitLabel="Add topics" onSubmit={save} onClose={onClose}>
      <TextAreaField label="Topics" rows={7} placeholder={"Limits\nDerivatives\nIntegrals"} field={form.field("names")} />
      <TextField label="Hours each one takes" hint="You can change it for a single topic afterwards." inputMode="decimal" field={form.field("time")} />
    </FormDialog>
  );
};

const EditTopic = ({ topic, onClose }: { topic: Row<"topics">; onClose: () => void }) => {
  const { rows: [examTopics, paperTopics] } = useRows("exam_topics", "past_paper_topics");
  const change = useChange();
  const remove = useDelete();
  const form = useForm(editSchema, { name: topic.name, time: asHours(topic.estimated_minutes) });
  const save = form.submit(async ({ name, time }) => {
    if (await change((store) => store.update("topics", topic.id, { name, estimated_minutes: time }), { done: "Topic saved" })) onClose();
  });
  const deleteTopic = async () => {
    const links = examTopics.filter((link) => link.topic_id === topic.id).map((link) => link.id);
    const missed = paperTopics.filter((link) => link.topic_id === topic.id).map((link) => link.id);
    if (await remove("Topic deleted", ["topics", [topic.id]], ["exam_topics", links], ["past_paper_topics", missed])) onClose();
  };
  return (
    <FormDialog title="Edit topic" submitLabel="Save changes" onSubmit={save} onClose={onClose} extra={<Button type="button" variant="ghost" onClick={deleteTopic}>Delete topic</Button>}>
      <TextField label="Topic" field={form.field("name")} />
      <TextField label="Hours it takes" inputMode="decimal" field={form.field("time")} />
    </FormDialog>
  );
};

const EditEstimate = ({ subject, onClose }: { subject: Row<"subjects">; onClose: () => void }) => {
  const change = useChange();
  const form = useForm(estimateSchema, { time: asHours(subject.estimated_minutes ?? DEFAULT_SUBJECT_MINUTES) });
  const save = form.submit(async ({ time }) => {
    if (await change((store) => store.update("subjects", subject.id, { estimated_minutes: time }), { done: "Study time saved" })) onClose();
  });
  return (
    <FormDialog title={`Study time for ${subject.name}`} submitLabel="Save changes" onSubmit={save} onClose={onClose}>
      <TextField label="Hours before an exam" hint="Used while the subject has no topics." inputMode="decimal" field={form.field("time")} />
    </FormDialog>
  );
};

// The topics of one subject, with how well each is known and how long it takes (roadmap ST11). The plan
// is made from these.
export const TopicList = ({ subject }: { subject: Row<"subjects"> }) => {
  const { rows: [allTopics, sessions] } = useRows("topics", "study_sessions");
  const [dialog, setDialog] = useState<"add" | "estimate" | Row<"topics"> | null>(null);
  const topics = allTopics.filter((topic) => topic.subject_id === subject.id).sort((a, b) => a.position - b.position);
  const studied = (id: string) =>
    sessions.reduce((sum, session) => (session.topic_id === id && session.status === "completed" ? sum + session.duration : sum), 0);

  return (
    <section aria-labelledby="topics" className="rounded-lg bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="topics" className="text-xl font-semibold">Topics</h2>
        <Button variant="outline" onClick={() => setDialog("add")}>Add topics</Button>
      </div>
      {topics.length === 0 ? (
        <p className="text-muted-foreground">
          Without topics, an exam in this subject is planned as {formatStudyTime((subject.estimated_minutes ?? DEFAULT_SUBJECT_MINUTES) * 60)} of
          study. Add the topics from your syllabus for a plan that knows what is left, or{" "}
          <button type="button" onClick={() => setDialog("estimate")} className="rounded-sm underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            change the hours
          </button>.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {topics.map((topic) => (
            <li key={topic.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-28">
                <p className="break-words font-medium">{topic.name}</p>
                <p className="text-sm text-muted-foreground">{formatStudyTime(studied(topic.id))} of {formatStudyTime(topic.estimated_minutes * 60)} studied</p>
              </div>
              <ConfidencePicker topic={topic} />
              <Button variant="ghost" size="icon" aria-label={`Edit ${topic.name}`} onClick={() => setDialog(topic)}><Pencil className="h-4 w-4" /></Button>
            </li>
          ))}
        </ul>
      )}
      {dialog === "add" && <AddTopics subjectId={subject.id} position={Math.max(-1, ...topics.map((topic) => topic.position)) + 1} onClose={() => setDialog(null)} />}
      {dialog === "estimate" && <EditEstimate subject={subject} onClose={() => setDialog(null)} />}
      {dialog && typeof dialog === "object" && <EditTopic topic={dialog} onClose={() => setDialog(null)} />}
    </section>
  );
};
