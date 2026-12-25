import { useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AiSource, useAiSource } from "@/components/AiSource";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useChange } from "@/data/hooks";
import { aiMessage, askAi } from "@/lib/askAi";
import { todayLocal } from "@/lib/localDate";

type Draft = { front: string; back: string; keep: boolean };

// Flashcards suggested by the AI from the student's own text (roadmap ST16). Nothing is saved until the student has
// seen the cards, and only those they keep.
const DraftCards = ({ subjectId, onClose }: { subjectId: string; onClose: () => void }) => {
  const source = useAiSource();
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [busy, setBusy] = useState(false);
  const change = useChange();
  const kept = (drafts ?? []).filter(({ keep, front, back }) => keep && front.trim() && back.trim());
  const edit = (index: number, part: Partial<Draft>) =>
    setDrafts((all) => all && all.map((draft, i) => (i === index ? { ...draft, ...part } : draft)));

  const write = async () => {
    setBusy(true);
    try {
      const { cards }: { cards: Omit<Draft, "keep">[] } = await (await askAi("draft-flashcards", { materialContent: source.text })).json();
      setDrafts(cards.map((card) => ({ ...card, keep: true })));
    } catch (error) {
      toast.error(aiMessage(error));
    } finally {
      setBusy(false);
    }
  };
  const save = async () => {
    setBusy(true);
    const rows = kept.map(({ front, back }) => ({ front: front.trim(), back: back.trim(), subject_id: subjectId, due: todayLocal() }));
    const saved = await change((store) => store.insert("flashcards", rows), { done: rows.length === 1 ? "1 card added" : `${rows.length} cards added` });
    setBusy(false);
    if (saved) onClose();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{drafts ? "Choose your cards" : "Draft cards with AI"}</DialogTitle>
          <DialogDescription>
            {drafts ? "The AI can be wrong. Check each card, change it, or leave it out." : "The AI writes up to 12 cards from your text. You choose which ones to keep."}
          </DialogDescription>
        </DialogHeader>
        {drafts ? (
          <ul className="divide-y divide-border">
            {drafts.map(({ front, back, keep }, i) => (
              <li key={i} className="flex gap-3 py-4 first:pt-0">
                <Checkbox className="mt-3" aria-label={`Keep card ${i + 1}`} checked={keep} onCheckedChange={(on) => edit(i, { keep: on === true })} />
                <div className="min-w-0 flex-1 space-y-2">
                  <Textarea rows={2} maxLength={2000} aria-label={`Question ${i + 1}`} disabled={!keep} value={front} onChange={(event) => edit(i, { front: event.target.value })} />
                  <Textarea rows={3} maxLength={4000} aria-label={`Answer ${i + 1}`} disabled={!keep} value={back} onChange={(event) => edit(i, { back: event.target.value })} />
                </div>
              </li>
            ))}
          </ul>
        ) : <AiSource source={source} notes subjectId={subjectId} />}
        <DialogFooter className="gap-2">
          <Button variant="outline" disabled={busy} onClick={onClose}>Cancel</Button>
          {drafts
            ? <Button disabled={busy || kept.length === 0} onClick={save}>{kept.length === 1 ? "Add 1 card" : `Add ${kept.length} cards`}</Button>
            : <Button disabled={busy || !source.ready} onClick={write}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Draft cards</Button>}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default DraftCards;
