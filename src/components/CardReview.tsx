import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useChange } from "@/data/hooks";
import type { Row } from "@/data/store";
import { AGAIN_BELOW, ANSWERS, review } from "@/lib/flashcards";
import { todayLocal } from "@/lib/localDate";

type Card = Row<"flashcards">;

// Asks the given cards one after the other (roadmap ST16). The list is fixed when the window opens. A card that
// did not go well comes again at the end; only its first answer counts for the schedule.
const CardReview = ({ cards, onClose }: { cards: Card[]; onClose: () => void }) => {
  const change = useChange();
  const [queue, setQueue] = useState(cards);
  const [answered, setAnswered] = useState<string[]>([]);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const reveal = useRef<HTMLButtonElement>(null);
  const card = queue[0];

  const answer = async (quality: number) => {
    setBusy(true);
    const saved = answered.includes(card.id)
      || await change((store) => store.update("flashcards", card.id, review(card, quality, todayLocal())), { failed: "Could not save the answer" });
    setBusy(false);
    if (!saved) return;
    setAnswered((ids) => [...ids, card.id]);
    setQueue(([first, ...rest]) => (quality < AGAIN_BELOW ? [...rest, first] : rest));
    setShown(false);
    // The answer buttons are gone now; the keyboard goes on at the next card.
    requestAnimationFrame(() => reveal.current?.focus());
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{card ? "Review cards" : "All done"}</DialogTitle>
          <DialogDescription>{card ? `${queue.length} to go` : "You have gone through all the cards that were due."}</DialogDescription>
        </DialogHeader>
        {card ? (
          <>
            <div aria-live="polite" className="space-y-4">
              <p className="whitespace-pre-wrap break-words text-xl font-semibold">{card.front}</p>
              {shown && <p className="whitespace-pre-wrap break-words border-t border-border pt-4 text-lg">{card.back}</p>}
            </div>
            {shown ? (
              <div role="group" aria-label="How did it go?" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {ANSWERS.map(({ label, quality }, i) => (
                  <Button key={label} variant="outline" disabled={busy} autoFocus={i === 0} onClick={() => answer(quality)}>{label}</Button>
                ))}
              </div>
            ) : <Button ref={reveal} onClick={() => setShown(true)}>Show the answer</Button>}
          </>
        ) : <Button onClick={onClose}>Close</Button>}
      </DialogContent>
    </Dialog>
  );
};

export default CardReview;
