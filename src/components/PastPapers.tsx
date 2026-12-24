import { useState } from "react";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { TextField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { useById, useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useForm } from "@/hooks/useForm";
import { decimal, fullDate } from "@/lib/format";
import { date, optionalNumber } from "@/lib/formValues";
import { todayLocal } from "@/lib/localDate";
import { lowered } from "@/lib/pastPapers";
import { formatStudyTime } from "@/lib/studyStats";

const schema = z.object({
  title: z.string().trim().min(1, "Give the paper a name").max(200, "Use at most 200 characters"),
  taken: date,
  score: optionalNumber(0, 10000),
  max: optionalNumber(0.01, 10000).transform((max) => max ?? 100),
  minutes: optionalNumber(1, 1440).refine((value) => value === null || Number.isInteger(value), "Enter whole minutes"),
  missed: z.array(z.string()),
});

const PaperDialog = ({ subjectId, paper, onClose }: { subjectId: string; paper?: Row<"past_papers">; onClose: () => void }) => {
  const { rows: [allTopics, allLinks] } = useRows("topics", "past_paper_topics");
  const change = useChange();
  const remove = useDelete();
  const topics = allTopics.filter((topic) => topic.subject_id === subjectId).sort((a, b) => a.position - b.position);
  const links = allLinks.filter((link) => link.paper_id === paper?.id);
  const form = useForm(schema, {
    title: paper?.title ?? "",
    taken: paper?.taken_on ?? todayLocal(),
    score: paper?.score?.toString() ?? "",
    max: paper?.max_score.toString() ?? "100",
    minutes: paper?.minutes?.toString() ?? "",
    missed: links.map((link) => link.topic_id),
  });
  const { values, set } = form;

  const save = form.submit(async ({ title, taken, score, max, minutes, missed }) => {
    const row = { title, taken_on: taken, score, max_score: max, minutes };
    const added = topics.filter(({ id }) => missed.includes(id) && !links.some((link) => link.topic_id === id));
    const saved = await change(async (store) => {
      const id = paper ? paper.id : (await store.insert("past_papers", [{ ...row, subject_id: subjectId }]))[0].id;
      if (paper) await store.update("past_papers", id, row);
      if (added.length > 0) await store.insert("past_paper_topics", added.map((topic) => ({ paper_id: id, topic_id: topic.id })));
      // Only topics that are new on the list, so that saving a paper again does not lower them again (D43).
      for (const topic of added) {
        const confidence = lowered(topic.confidence);
        if (confidence !== topic.confidence) await store.update("topics", topic.id, { confidence });
      }
      const dropped = links.filter((link) => !missed.includes(link.topic_id)).map((link) => link.id);
      if (dropped.length > 0) await store.remove("past_paper_topics", dropped);
    }, { done: added.length > 0 ? "Paper saved. The missed topics get more time in your plan." : "Paper saved" });
    if (saved) onClose();
  });
  const deletePaper = async () => {
    if (await remove("Paper deleted", ["past_papers", [paper!.id]], ["past_paper_topics", links.map((link) => link.id)])) onClose();
  };

  return (
    <FormDialog
      title={paper ? "Edit past paper" : "Add a past paper"}
      submitLabel={paper ? "Save changes" : "Add paper"}
      onSubmit={save}
      onClose={onClose}
      extra={paper && <Button type="button" variant="ghost" onClick={deletePaper}>Delete paper</Button>}
    >
      <TextField label="Paper" placeholder="Final exam 2025" field={form.field("title")} />
      <TextField label="Day you did it" type="date" field={form.field("taken")} />
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
        <TextField label="Score" inputMode="decimal" field={form.field("score")} />
        <TextField label="Out of" inputMode="decimal" field={form.field("max")} />
        <TextField label="Minutes taken" inputMode="numeric" field={form.field("minutes")} />
      </div>
      {topics.length > 0 ? (
        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium">Topics that went wrong</legend>
          {topics.map(({ id, name }) => (
            <div key={id} className="flex items-center gap-2">
              <Checkbox
                id={`missed-${id}`}
                checked={values.missed.includes(id)}
                onCheckedChange={(on) => set({ missed: on ? [...values.missed, id] : values.missed.filter((other) => other !== id) })}
              />
              <Label htmlFor={`missed-${id}`} className="font-normal">{name}</Label>
            </div>
          ))}
        </fieldset>
      ) : <p className="text-sm text-muted-foreground">Add the subject's topics to note which ones went wrong.</p>}
    </FormDialog>
  );
};

// Past papers of one subject with their scores (roadmap ST15).
export const PastPapers = ({ subjectId }: { subjectId: string }) => {
  const { rows: [allPapers, links, topics] } = useRows("past_papers", "past_paper_topics", "topics");
  const topicOf = useById(topics);
  const [dialog, setDialog] = useState<"add" | Row<"past_papers"> | null>(null);
  const papers = allPapers.filter((paper) => paper.subject_id === subjectId).sort((a, b) => b.taken_on.localeCompare(a.taken_on));
  return (
    <section aria-labelledby="past-papers" className="rounded-lg bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="past-papers" className="text-xl font-semibold">Past papers</h2>
        <Button variant="outline" onClick={() => setDialog("add")}>Add a paper</Button>
      </div>
      {papers.length === 0 ? (
        <p className="text-muted-foreground">Note each old exam you try. Topics that went wrong get more time in your plan.</p>
      ) : (
        <ul className="divide-y divide-border">
          {papers.map((paper) => {
            const missed = links.filter((link) => link.paper_id === paper.id).flatMap((link) => topicOf.get(link.topic_id)?.name ?? []);
            return (
              <li key={paper.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1">
                  <p className="break-words font-medium">{paper.title}</p>
                  <p className="text-sm text-muted-foreground">{fullDate(paper.taken_on)}{paper.minutes && `, ${formatStudyTime(paper.minutes * 60)}`}</p>
                  {missed.length > 0 && <p className="break-words text-sm text-muted-foreground">Went wrong: {missed.join(", ")}</p>}
                </div>
                {paper.score !== null && <p className="pt-0.5">{decimal((paper.score / paper.max_score) * 100, 1)}%</p>}
                <Button variant="ghost" size="icon" aria-label={`Edit ${paper.title}`} onClick={() => setDialog(paper)}><Pencil className="h-4 w-4" /></Button>
              </li>
            );
          })}
        </ul>
      )}
      {dialog && <PaperDialog subjectId={subjectId} paper={dialog === "add" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </section>
  );
};
