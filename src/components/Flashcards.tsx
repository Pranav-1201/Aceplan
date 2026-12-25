import { lazy, Suspense, useState } from "react";
import { Pencil } from "lucide-react";
import { z } from "zod";
import { SelectField, TextAreaField } from "@/components/Fields";
import { FormDialog } from "@/components/FormDialog";
import { Button } from "@/components/ui/button";
import { useById, useChange, useDelete, useRows } from "@/data/hooks";
import type { Row } from "@/data/store";
import { useAiTools } from "@/hooks/useAiTools";
import { useForm } from "@/hooks/useForm";
import { dueCards } from "@/lib/flashcards";
import { fullDate } from "@/lib/format";
import { todayLocal } from "@/lib/localDate";

const CardReview = lazy(() => import("@/components/CardReview"));
const DraftCards = lazy(() => import("@/components/DraftCards"));

const schema = z.object({
  front: z.string().trim().min(1, "Write a question").max(2000, "Use at most 2000 characters"),
  back: z.string().trim().min(1, "Write the answer").max(4000, "Use at most 4000 characters"),
  topic: z.string(),
});

const CardDialog = ({ subjectId, card, onClose }: { subjectId: string; card?: Row<"flashcards">; onClose: () => void }) => {
  const { rows: [allTopics] } = useRows("topics");
  const topics = allTopics.filter((topic) => topic.subject_id === subjectId).sort((a, b) => a.position - b.position);
  const change = useChange();
  const remove = useDelete();
  const form = useForm(schema, { front: card?.front ?? "", back: card?.back ?? "", topic: card?.topic_id ?? "" });
  const save = form.submit(async ({ front, back, topic }) => {
    const row = { front, back, topic_id: topic || null };
    const saved = await change(
      (store) => (card ? store.update("flashcards", card.id, row) : store.insert("flashcards", [{ ...row, subject_id: subjectId, due: todayLocal() }])),
      { done: card ? "Card saved" : "Card added" },
    );
    if (!saved) return;
    // Cards are written in a row, so the window stays for the next one.
    if (card) onClose();
    else form.set({ front: "", back: "" });
  });
  return (
    <FormDialog
      title={card ? "Edit card" : "Add cards"}
      description={card ? undefined : "The window stays open for the next card."}
      submitLabel={card ? "Save changes" : "Add card"}
      onSubmit={save}
      onClose={onClose}
      extra={card && <Button type="button" variant="ghost" onClick={async () => { if (await remove("Card deleted", ["flashcards", [card.id]])) onClose(); }}>Delete card</Button>}
    >
      <TextAreaField label="Question" rows={3} field={form.field("front")} />
      <TextAreaField label="Answer" rows={4} field={form.field("back")} />
      {topics.length > 0 && <SelectField label="Topic" field={form.field("topic")} options={[{ value: "", label: "No topic" }, ...topics.map(({ id, name }) => ({ value: id, label: name }))]} />}
    </FormDialog>
  );
};

// The cards of one subject.
export const Flashcards = ({ subjectId }: { subjectId: string }) => {
  const { rows: [allCards, topics] } = useRows("flashcards", "topics");
  const topicOf = useById(topics);
  const [dialog, setDialog] = useState<"add" | "review" | "draft" | Row<"flashcards"> | null>(null);
  const aiTools = useAiTools();
  const cards = allCards.filter((card) => card.subject_id === subjectId);
  const today = todayLocal();
  const due = dueCards(cards, today);
  return (
    <section aria-labelledby="flashcards" className="rounded-lg bg-card p-4 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id="flashcards" className="text-xl font-semibold">Flashcards</h2>
        <div className="flex flex-wrap gap-2">
          {due.length > 0 && <Button onClick={() => setDialog("review")}>Review {due.length}</Button>}
          <Button variant="outline" onClick={() => setDialog("add")}>Add cards</Button>
          {aiTools && <Button variant="outline" onClick={() => setDialog("draft")}>Draft with AI</Button>}
        </div>
      </div>
      {cards.length === 0 ? (
        <p className="text-muted-foreground">Write a question and its answer. A card you know comes back later and later, one you forgot comes back tomorrow.</p>
      ) : (
        <details>
          <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">All cards, {cards.length}</summary>
          <ul className="mt-3 divide-y divide-border">
            {cards.map((card) => (
              <li key={card.id} className="flex items-start gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 break-words font-medium">{card.front}</p>
                  <p className="text-sm text-muted-foreground">
                    {topicOf.has(card.topic_id ?? "") && `${topicOf.get(card.topic_id!)!.name}, `}{card.due <= today ? "due now" : `next on ${fullDate(card.due)}`}
                  </p>
                </div>
                <Button variant="ghost" size="icon" aria-label={`Edit ${card.front.slice(0, 80)}`} onClick={() => setDialog(card)}><Pencil className="h-4 w-4" /></Button>
              </li>
            ))}
          </ul>
        </details>
      )}
      {dialog === "review" && <Suspense fallback={null}><CardReview cards={due} onClose={() => setDialog(null)} /></Suspense>}
      {dialog === "draft" && <Suspense fallback={null}><DraftCards subjectId={subjectId} onClose={() => setDialog(null)} /></Suspense>}
      {dialog && dialog !== "review" && dialog !== "draft" && <CardDialog subjectId={subjectId} card={dialog === "add" ? undefined : dialog} onClose={() => setDialog(null)} />}
    </section>
  );
};

/** On the Today page: all cards that are due, of every subject. Nothing when there are none. */
export const DueCards = () => {
  const { rows: [cards] } = useRows("flashcards");
  const [open, setOpen] = useState(false);
  const due = dueCards(cards, todayLocal());
  if (due.length === 0 && !open) return null;
  return (
    <section aria-label="Flashcards" className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-card p-4 sm:px-6">
      <p className="font-medium">{due.length === 0 ? "No flashcards due" : due.length === 1 ? "1 flashcard is due" : `${due.length} flashcards are due`}</p>
      <Button size="sm" disabled={due.length === 0} onClick={() => setOpen(true)}>Review</Button>
      {open && <Suspense fallback={null}><CardReview cards={due} onClose={() => setOpen(false)} /></Suspense>}
    </section>
  );
};
