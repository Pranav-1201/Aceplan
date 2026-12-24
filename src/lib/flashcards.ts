import { addDays } from "./localDate";

// The SM-2 schedule (roadmap ST16, decision D44), as published by SuperMemo in "Application of a computer to
// improve the results obtained in working with the SuperMemo method".

export interface Schedule {
  ease: number;
  interval_days: number;
  repetitions: number;
}

/** The answers offered, with the quality that SM-2 gives them (0 to 5). Below 3 is a failure. */
export const ANSWERS = [
  { label: "Forgot", quality: 1 },
  { label: "Hard", quality: 3 },
  { label: "Good", quality: 4 },
  { label: "Easy", quality: 5 },
];
/** Below this, a card comes again in the same sitting, without counting a second time. */
export const AGAIN_BELOW = 4;
const LONGEST = 36500; // The limit in the database.

export function review(card: Schedule, quality: number, today: string): Schedule & { due: string } {
  // A failed card starts from the beginning, and its ease stays as it is.
  if (quality < 3) return { ease: card.ease, repetitions: 0, interval_days: 1, due: addDays(today, 1) };
  const step = 5 - quality;
  // Two decimals, as saved.
  const ease = Math.max(1.3, Math.round((card.ease + 0.1 - step * (0.08 + step * 0.02)) * 100) / 100);
  const repetitions = card.repetitions + 1;
  // A fraction of a day is rounded up; the inner rounding removes the dust of binary fractions first.
  const next = repetitions === 1 ? 1 : repetitions === 2 ? 6 : Math.ceil(Math.round(card.interval_days * ease * 100) / 100);
  const interval_days = Math.min(LONGEST, next);
  return { ease, repetitions, interval_days, due: addDays(today, interval_days) };
}

export const dueCards = <C extends { due: string; created_at: string }>(cards: C[], today: string): C[] =>
  cards.filter(({ due }) => due <= today).sort((a, b) => a.due.localeCompare(b.due) || a.created_at.localeCompare(b.created_at));
